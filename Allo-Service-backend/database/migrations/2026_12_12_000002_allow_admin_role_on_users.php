<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['client', 'prestataire', 'admin'])->change();
        });
    }

    public function down(): void
    {
        if (DB::table('users')->where('role', 'admin')->exists()) {
            throw new RuntimeException('Remove admin users before reverting the admin role migration.');
        }

        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['client', 'prestataire'])->change();
        });
    }
};
