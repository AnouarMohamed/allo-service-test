<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('app:create-admin', function () {
    $name = trim((string) $this->ask('Name'));
    $email = trim((string) $this->ask('Email address'));
    $password = (string) $this->secret('Password (at least 8 characters)');

    if (!$name || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
        $this->error('Enter a name, a valid email address, and a password of at least 8 characters.');
        return 1;
    }

    if (User::where('email', $email)->exists()) {
        $this->error('That email address already belongs to an account.');
        return 1;
    }

    User::create([
        'name' => $name,
        'email' => $email,
        'password' => Hash::make($password),
        'role' => 'admin',
    ]);

    $this->info('Admin account created.');
    return 0;
})->purpose('Create a local admin account interactively');
