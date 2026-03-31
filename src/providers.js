require('dotenv').config();
const axios = require('axios');

const providers = {
  openai: {
    baseURL: 'https://api.openai.com/v1',
    keyEnv: 'OPENAI_API_KEY'
  },
  anthropic: {
    baseURL: 'https://api.anthropic.com/v1',
    keyEnv: 'ANTHROPIC_API_KEY'
  },
  ollama: {
    baseURL: 'http://localhost:11434',
    keyEnv: null
  }
};

async function callOpenAI({ model, messages }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY not set');
  
  const response = await axios.post(
    'https://api.openai.com/v1/chat/completions',
    { model, messages, temperature: 0.7 },
    { headers: { Authorization: `Bearer ${apiKey}` }, timeout: 60000 }
  );
  
  return response.data.choices[0].message.content;
}

async function callAnthropic({ model, messages }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not set');
  
  // Convert messages format for Claude
  const systemMsg = messages.find(m => m.role === 'system');
  const conversation = messages.filter(m => m.role !== 'system');
  
  const response = await axios.post(
    'https://api.anthropic.com/v1/messages',
    {
      model: model || 'claude-3-opus-20240229',
      max_tokens: 4096,
      system: systemMsg?.content,
      messages: conversation.map(m => ({ role: m.role, content: m.content }))
    },
    { 
      headers: { 
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      timeout: 60000 
    }
  );
  
  return response.data.content[0].text;
}

async function callOllama({ model, messages }) {
  const response = await axios.post(
    'http://localhost:11434/api/chat',
    {
      model: model || 'llama2',
      messages,
      stream: false
    },
    { timeout: 120000 }
  );
  
  return response.data.message.content;
}

async function callProvider(name, params) {
  switch (name) {
    case 'openai':
      return callOpenAI(params);
    case 'anthropic':
      return callAnthropic(params);
    case 'ollama':
      return callOllama(params);
    default:
      throw new Error(`Unknown provider: ${name}`);
  }
}

module.exports = { callProvider, providers };
