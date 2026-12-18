# Aurora Helper (AI) — server setup

`public/ai-helper/ask.php` ships with every build. It needs this folder on the
server at `~/aurora-ai` (outside `public_html`, so nothing here can be downloaded):

```
~/aurora-ai/
  composer.json   this folder's file
  vendor/         composer install
  config.php      the API key (copied from config.example.php)
  usage/          made by ask.php: question counts per user
```

Setup, once:

1. Copy `composer.json` to `~/aurora-ai/` and run `php ~/composer.phar install --no-dev` there.
2. Copy `config.example.php` to `~/aurora-ai/config.php`, then put the API key in
   it yourself (cPanel File Manager), and run `chmod 600 ~/aurora-ai/config.php`.

Until both are there, the Ask AI tab says "The AI helper isn't set up yet" and
the Help tab still works.

Model: `claude-opus-5-5`, low effort, short plain-text answers. Each user is
limited to `per_hour` / `per_day` questions (see config).
