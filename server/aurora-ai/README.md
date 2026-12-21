# Aurora Helper (AI): server setup

`public/ai-helper/ask.php` ships with every build and sends questions to Groq.
It needs this folder on the server at `~/aurora-ai` (outside `public_html`, so
nothing here can be downloaded):

```
~/aurora-ai/
  config.php      the Groq API key (copied from config.example.php)
  usage/          made by ask.php: question counts per user
```

Setup, once: copy `config.example.php` to `~/aurora-ai/config.php`, put the key
in it yourself (cPanel File Manager), and run `chmod 600 ~/aurora-ai/config.php`.

Until the key is there, the Ask AI tab says "The AI helper isn't set up yet"
and the Help tab still works.

Each user is limited to `per_hour` / `per_day` questions. Groq also limits the
whole account; see console.groq.com/settings/limits. When that runs out, users
are told to try again later.

What is sent to Groq: the question, the last few chat messages, the help guide,
and the user's approval counts.
