<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check');
            DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('client', 'prestataire', 'admin'))");

            return;
        }

        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['client', 'prestataire', 'admin'])->change();
        });
    }

    public function down(): void
    {
        if (DB::table('users')->where('role', 'admin')->exists()) {
            throw new RuntimeException('Remove admin users before reverting the admin role migration.');
        }

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check');
            DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('client', 'prestataire'))");

            return;
        }

        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['client', 'prestataire'])->change();
        });
    }
};
