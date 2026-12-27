<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

/** The developer's support login: made on the server, works like the owner's, cannot be changed from the app. */
class DeveloperLoginTest extends TestCase
{
    use RefreshDatabase;

    private const EMAIL = 'dev@example.test';

    /** Runs the command and returns the password it prints. */
    private function makeLogin(): string
    {
        $this->assertSame(0, Artisan::call('workshop:developer', ['email' => self::EMAIL]));
        preg_match('/once\): (\S+)/', Artisan::output(), $m);

        return $m[1];
    }

    public function test_it_signs_in_and_leaves_the_owner_alone(): void
    {
        $owner = User::factory()->create()->fresh()->getAttributes();
        $password = $this->makeLogin();

        $this->post('/login', ['email' => self::EMAIL, 'password' => $password])->assertSessionHasNoErrors();
        $this->assertAuthenticated();
        foreach (['/', '/calendar', '/jobs', '/customers', '/quotes', '/invoices', '/settings/company'] as $url) {
            $this->get($url)->assertOk();
        }
        $this->assertSame($owner, User::find($owner['id'])->getAttributes());
    }

    public function test_it_cannot_be_changed_from_the_app(): void
    {
        User::factory()->create(['name' => 'Savininkas', 'email' => 'owner@example.test']);
        $password = $this->makeLogin();
        $dev = User::firstWhere('email', self::EMAIL);
        $before = $dev->getAttributes();
        $this->actingAs($dev);

        $this->get('/settings/account')->assertDontSee(self::EMAIL)->assertInertia(fn ($page) => $page
            ->where('locked', true)->where('user', ['name' => 'Savininkas', 'email' => 'owner@example.test'])
            ->where('auth.user.name', 'MA Engine Lab')->where('auth.user.email', null));
        $this->patch('/settings/account', ['name' => 'X', 'email' => 'x@example.test'])->assertForbidden();
        $this->put('/settings/password', ['current_password' => $password, 'password' => 'New-pass-12345', 'password_confirmation' => 'New-pass-12345'])->assertForbidden();
        $this->assertSame($before, $dev->fresh()->getAttributes());
        $this->assertSame(['Savininkas', 'owner@example.test'], array_values(User::firstWhere('name', 'Savininkas')->only('name', 'email')));
    }

    public function test_the_owner_still_changes_their_own_account_and_cannot_become_a_developer(): void
    {
        $owner = User::factory()->create();
        $this->actingAs($owner);

        $this->get('/settings/account')->assertInertia(fn ($page) => $page->where('locked', false));
        $this->patch('/settings/account', ['name' => 'Savininkas', 'email' => 'owner@example.test', 'is_developer' => true])->assertSessionHasNoErrors();
        $this->put('/settings/password', ['current_password' => 'password', 'password' => 'New-pass-12345', 'password_confirmation' => 'New-pass-12345'])->assertSessionHasNoErrors();
        $this->assertTrue(password_verify('New-pass-12345', $owner->fresh()->password));
        $this->assertSame(['Savininkas', false], [$owner->fresh()->name, $owner->fresh()->is_developer]);
    }

    public function test_the_command_gives_a_new_password_removes_the_login_and_never_touches_the_owner(): void
    {
        $owner = User::factory()->create(['email' => 'owner@example.test']);
        $this->assertSame(1, Artisan::call('workshop:developer', ['email' => 'owner@example.test']));
        $this->assertSame(1, Artisan::call('workshop:developer', ['email' => 'owner@example.test', '--remove' => true]));
        $this->assertSame($owner->fresh()->password, $owner->password);

        $this->assertNotSame($this->makeLogin(), $this->makeLogin());
        $this->assertSame(2, User::count());
        Artisan::call('workshop:developer', ['email' => self::EMAIL, '--remove' => true]);
        $this->assertSame(['owner@example.test'], User::pluck('email')->all());
    }
}
