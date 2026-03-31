const readline = require('readline');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const { callProvider, providers } = require('./providers');

const SESSION_DIR = path.join(os.homedir(), '.agent-chat');
const VALID_NAME = /^[a-zA-Z0-9_-]+$/;

class ChatSession {
  constructor(name = 'default') {
    this.name = name;
    this.messages = [];
    this.provider = process.env.DEFAULT_PROVIDER || 'openai';
    this.model = process.env.DEFAULT_MODEL || 'gpt-4';
    this.systemPrompt = '';
  }

  async load() {
    const file = path.join(SESSION_DIR, `${this.name}.json`);
    try {
      const data = await fs.readFile(file, 'utf8');
      const saved = JSON.parse(data);
      this.messages = saved.messages || [];
      this.provider = saved.provider || this.provider;
      this.model = saved.model || this.model;
      this.systemPrompt = saved.systemPrompt || '';
    } catch {
      // New session
    }
  }

  async save() {
    await fs.mkdir(SESSION_DIR, { recursive: true });
    const file = path.join(SESSION_DIR, `${this.name}.json`);
    await fs.writeFile(file, JSON.stringify({
      name: this.name,
      provider: this.provider,
      model: this.model,
      systemPrompt: this.systemPrompt,
      messages: this.messages,
      updatedAt: new Date().toISOString()
    }, null, 2));
  }

  addMessage(role, content) {
    this.messages.push({ role, content, timestamp: Date.now() });
  }

  getContext() {
    const ctx = [];
    if (this.systemPrompt) {
      ctx.push({ role: 'system', content: this.systemPrompt });
    }
    ctx.push(...this.messages.slice(-20)); // Keep last 20 messages
    return ctx;
  }
}

const commands = {
  help() {
    console.log('\n📖 Commands:');
    console.log('  /provider <name>   - Switch provider (openai/anthropic/ollama)');
    console.log('  /model <name>      - Change model');
    console.log('  /system <prompt>   - Set system prompt');
    console.log('  /save <name>       - Save session');
    console.log('  /load <name>       - Load session');
    console.log('  /list              - List saved sessions');
    console.log('  /export <format>   - Export (md/json)');
    console.log('  /info              - Show current config');
    console.log('  /clear             - Clear conversation');
    console.log('  exit               - Quit\n');
  },

  info(session) {
    console.log(`\nℹ️  Current Config:`);
    console.log(`  Session: ${session.name}`);
    console.log(`  Provider: ${session.provider}`);
    console.log(`  Model: ${session.model}`);
    console.log(`  Messages: ${session.messages.length}`);
    console.log(`  System: ${session.systemPrompt ? 'Set' : 'None'}\n`);
  },

  async provider(session, name) {
    if (!providers[name]) {
      console.log(`❌ Unknown provider: ${name}`);
      console.log(`   Available: ${Object.keys(providers).join(', ')}`);
      return;
    }
    session.provider = name;
    console.log(`✅ Provider switched to: ${name}`);
  },

  model(session, name) {
    session.model = name;
    console.log(`✅ Model set to: ${name}`);
  },

  system(session, ...args) {
    session.systemPrompt = args.join(' ');
    console.log(`✅ System prompt updated`);
  },

  async save(session, name) {
    if (!VALID_NAME.test(name)) {
      console.log('❌ Invalid session name');
      return;
    }
    session.name = name;
    await session.save();
    console.log(`✅ Session saved: ${name}`);
  },

  async load(session, name) {
    if (!VALID_NAME.test(name)) {
      console.log('❌ Invalid session name');
      return;
    }
    session.name = name;
    await session.load();
    console.log(`✅ Session loaded: ${name} (${session.messages.length} messages)`);
  },

  async list() {
    try {
      await fs.mkdir(SESSION_DIR, { recursive: true });
      const files = await fs.readdir(SESSION_DIR);
      const sessions = files.filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''));
      
      if (sessions.length === 0) {
        console.log('📭 No saved sessions');
        return;
      }
      
      console.log('\n💾 Saved Sessions:');
      sessions.forEach(s => console.log(`  - ${s}`));
      console.log();
    } catch {
      console.log('📭 No saved sessions');
    }
  },

  async export(session, format) {
    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `${session.name}-${timestamp}.${format}`;
    
    if (format === 'json') {
      await fs.writeFile(filename, JSON.stringify(session.messages, null, 2));
    } else if (format === 'md') {
      const md = session.messages.map(m => {
        const time = new Date(m.timestamp).toLocaleString();
        return `**${m.role.toUpperCase()}** (${time}):\n${m.content}\n---\n`;
      }).join('\n');
      await fs.writeFile(filename, md);
    } else {
      console.log('❌ Format must be: json or md');
      return;
    }
    
    console.log(`✅ Exported to: ${filename}`);
  },

  clear(session) {
    session.messages = [];
    console.log('✅ Conversation cleared');
  }
};

async function main() {
  const args = process.argv.slice(2);
  const sessionName = args[0] || 'default';
  
  const session = new ChatSession(sessionName);
  await session.load();
  
  console.log(`\n🤖 Agent Chat CLI`);
  console.log(`Session: ${session.name}`);
  console.log(`Provider: ${session.provider}`);
  console.log(`Type /help for commands, exit to quit\n`);
  
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: `${session.provider}> `
  });
  
  rl.prompt();
  
  rl.on('line', async (line) => {
    const input = line.trim();
    if (!input) {
      rl.prompt();
      return;
    }
    
    if (input === 'exit') {
      await session.save();
      console.log('👋 Goodbye!');
      rl.close();
      return;
    }
    
    // Handle commands
    if (input.startsWith('/')) {
      const parts = input.slice(1).split(' ');
      const cmd = parts[0];
      const args = parts.slice(1);
      
      if (commands[cmd]) {
        await commands[cmd](session, ...args);
      } else {
        console.log('❌ Unknown command. Type /help');
      }
      
      rl.setPrompt(`${session.provider}> `);
      rl.prompt();
      return;
    }
    
    // Chat with AI
    session.addMessage('user', input);
    
    try {
      process.stdout.write('🤔 Thinking...');
      const response = await callProvider(session.provider, {
        model: session.model,
        messages: session.getContext()
      });
      process.stdout.write('\r            \r');
      
      console.log(`🤖 ${response}\n`);
      session.addMessage('assistant', response);
      await session.save();
    } catch (error) {
      console.log(`\n❌ Error: ${error.message}`);
    }
    
    rl.prompt();
  });
}

main().catch(console.error);
