<?php

// Copy to ~/aurora-ai/config.php on the server and fill in the key there.
// Never commit the real config.php, and never put it inside public_html.
return [
    // Anthropic API key from the Claude Console (console.anthropic.com).
    'api_key' => '',

    // Feedmill API, used to check that the person asking is logged in.
    'api_base' => 'http://aurora-feedmill.rdfmis.com/backend/public',

    // Questions each user may ask, to keep the cost down.
    'per_hour' => 20,
    'per_day' => 60,
];
