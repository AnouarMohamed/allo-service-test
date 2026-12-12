<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Category;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['nom' => 'Plomberie', 'icone' => 'wrench'],
            ['nom' => 'Électricité', 'icone' => 'bolt'],
            ['nom' => 'Peinture', 'icone' => 'paint-roller'],
            ['nom' => 'Jardinage', 'icone' => 'leaf'],
            ['nom' => 'Climatisation', 'icone' => 'snowflake'],
            ['nom' => 'Menuiserie', 'icone' => 'hammer'],
        ];

        foreach ($categories as $category) {
            Category::firstOrCreate(['nom' => $category['nom']], ['icone' => $category['icone']]);
        }
    }
}
