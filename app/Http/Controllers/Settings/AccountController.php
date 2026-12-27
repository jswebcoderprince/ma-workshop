<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/** The owner's own login: name, email, password. */
class AccountController extends Controller
{
    public function edit(Request $request): Response
    {
        $locked = (bool) $request->user()->is_developer;
        // The support login sees the owner's account, read-only: only the owner changes it, after signing in.
        $user = $locked ? User::query()->where('is_developer', false)->orderBy('id')->firstOrFail() : $request->user();

        return Inertia::render('settings/account', [
            'user' => $user->only('name', 'email'),
            'locked' => $locked,
        ]);
    }

    public function updateProfile(ProfileUpdateRequest $request): RedirectResponse
    {
        $this->denyDeveloper($request);
        $request->user()->fill($request->validated())->save();
        ActivityLog::record('account.updated', $request->user());

        return back()->with('status', 'saved');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $this->denyDeveloper($request);
        $validated = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', Password::defaults(), 'confirmed'],
        ]);

        $request->user()->update(['password' => Hash::make($validated['password'])]);
        ActivityLog::record('account.password', $request->user());

        return back()->with('status', 'saved');
    }

    /** The developer login changes only on the server (php artisan workshop:developer). */
    private function denyDeveloper(Request $request): void
    {
        abort_if((bool) $request->user()->is_developer, 403);
    }
}
