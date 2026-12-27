<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The developer's support login. It opens the same app as the owner's login, and its name, email and password can only
 * be changed here, on the server. What it does is recorded in activity_log under its own user id.
 */
class DeveloperLogin extends Command
{
    protected $signature = 'workshop:developer {email : Login email} {--remove : Delete this developer login}';

    protected $description = 'Create the developer login, give it a new password, or remove it';

    public function handle(): int
    {
        $email = Str::lower(trim((string) $this->argument('email')));
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('Not a valid email address.');

            return self::FAILURE;
        }

        $user = User::firstWhere('email', $email);
        if ($user && ! $user->is_developer) {
            $this->error('This email belongs to the owner\'s login. Nothing was changed.');

            return self::FAILURE;
        }

        if ($this->option('remove')) {
            if ($user) {
                DB::table('sessions')->where('user_id', $user->id)->delete();
                $user->delete();
            }
            $this->info($user ? 'Developer login removed.' : 'No such developer login.');

            return self::SUCCESS;
        }

        $password = Str::password(24, symbols: false);
        $user ??= new User(['name' => 'Developer', 'email' => $email]);
        $user->forceFill(['password' => $password, 'is_developer' => true, 'email_verified_at' => now(), 'remember_token' => null])->save();
        // A new password signs out every device that used the old one.
        DB::table('sessions')->where('user_id', $user->id)->delete();

        $this->info("Developer login: {$email}");
        $this->line("Password (shown once): {$password}");

        return self::SUCCESS;
    }
}
