<?php

// Copy to ~/aurora-ai/config.php on the server and fill in the key there.
// Never commit the real config.php, and never put it inside public_html.
return [
    // Groq API key from console.groq.com > API Keys (starts with gsk_).
    'groq_api_key' => '',

    // Groq retires models often. If the AI stops working, check
    // console.groq.com/docs/models and change this.
    'model' => 'openai/gpt-oss-120b',

    // Feedmill API, used to check that the person asking is logged in.
    'api_base' => 'http://aurora-feedmill.rdfmis.com/backend/public',

    // Questions each user may ask. Groq's own limits are shared by the
    // whole account, so keep these low on the free plan.
    'per_hour' => 10,
    'per_day' => 20,
];
