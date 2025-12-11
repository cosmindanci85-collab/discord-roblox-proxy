// server.js - Discord to Roblox Proxy Server (Render.com Ready)
const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 10000;

// ===== CONFIGURARE - COMPLETEAZĂ AICI =====
const CONFIG = {
    DISCORD_BOT_TOKEN: process.env.DISCORD_BOT_TOKEN || '1448593021288579185',
    ALLOWED_DISCORD_ID: process.env.ALLOWED_DISCORD_ID || '410514044768878593',
    CHANNEL_ID: process.env.CHANNEL_ID || '1435298912184434778',
    MESSAGE_LIMIT: 50,
    CACHE_DURATION: 5000
};
// ==========================================

// Enable CORS pentru Roblox
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'OPTIONS'],
    credentials: false
}));

app.use(express.json());

// Cache simplu pentru a reduce API calls
let messageCache = {
    data: null,
    timestamp: 0
};

// Health check pentru Render
app.get('/health', (req, res) => {
    res.status(200).json({ 
        status: 'healthy',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// Endpoint principal pentru a prelua mesajele
app.get('/api/messages', async (req, res) => {
    try {
        // Verifică dacă bot token-ul este configurat
        if (!CONFIG.DISCORD_BOT_TOKEN || CONFIG.DISCORD_BOT_TOKEN === '1448593021288579185') {
            return res.status(500).json({
                success: false,
                error: 'Bot token not configured',
                message: 'Please set DISCORD_BOT_TOKEN environment variable'
            });
        }

        // Verifică cache
        const now = Date.now();
        if (messageCache.data && (now - messageCache.timestamp) < CONFIG.CACHE_DURATION) {
            console.log('📦 Serving from cache');
            return res.json(messageCache.data);
        }

        console.log('🔍 Fetching messages from Discord...');
        
        // Preia mesajele din Discord
        const response = await axios.get(
            `https://discord.com/api/v10/channels/${CONFIG.CHANNEL_ID}/messages`,
            {
                headers: {
                    'Authorization': `Bot ${CONFIG.DISCORD_BOT_TOKEN}`,
                    'Content-Type': 'application/json'
                },
                params: {
                    limit: CONFIG.MESSAGE_LIMIT
                },
                timeout: 10000
            }
        );

        // Procesează mesajele
        const processedMessages = response.data
            .filter(msg => {
                return msg.content && msg.content.includes('|');
            })
            .map(msg => {
                return {
                    id: msg.id,
                    content: msg.content,
                    author: msg.author.username,
                    timestamp: msg.timestamp,
                    authorId: msg.author.id
                };
            });

        // Salvează în cache
        messageCache = {
            data: {
                success: true,
                messages: processedMessages,
                count: processedMessages.length,
                timestamp: new Date().toISOString()
            },
            timestamp: now
        };

        console.log(`✅ Found ${processedMessages.length} server messages`);
        res.json(messageCache.data);

    } catch (error) {
        console.error('❌ Error fetching messages:', error.message);
        
        if (error.response) {
            return res.status(error.response.status).json({
                success: false,
                error: 'Discord API Error',
                message: error.response.data.message || 'Unknown error',
                code: error.response.status
            });
        }

        res.status(500).json({
            success: false,
            error: 'Server Error',
            message: error.message
        });
    }
});

// Endpoint pentru a testa conexiunea
app.get('/api/health', (req, res) => {
    res.json({
        status: 'online',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        config: {
            channelId: CONFIG.CHANNEL_ID,
            messageLimit: CONFIG.MESSAGE_LIMIT,
            cacheEnabled: true,
            tokenConfigured: CONFIG.DISCORD_BOT_TOKEN !== '1448593021288579185'
        }
    });
});

// Endpoint pentru a trimite un mesaj de test în Discord
app.post('/api/test-message', async (req, res) => {
    try {
        if (!CONFIG.DISCORD_BOT_TOKEN || CONFIG.DISCORD_BOT_TOKEN === '1448593021288579185') {
            return res.status(500).json({
                success: false,
                error: 'Bot token not configured'
            });
        }

        const testMessage = `Test Server | 50.5M | 142823291:test-job-id-${Date.now()}`;
        
        await axios.post(
            `https://discord.com/api/v10/channels/${CONFIG.CHANNEL_ID}/messages`,
            {
                content: testMessage
            },
            {
                headers: {
                    'Authorization': `Bot ${CONFIG.DISCORD_BOT_TOKEN}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        res.json({
            success: true,
            message: 'Test message sent to Discord',
            content: testMessage
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Endpoint principal (redirect)
app.get('/', (req, res) => {
    res.json({
        name: 'Discord-Roblox Proxy Server',
        version: '1.0.0',
        platform: 'Render.com',
        endpoints: {
            messages: '/api/messages',
            health: '/api/health',
            test: '/api/test-message',
            healthCheck: '/health'
        },
        status: 'running'
    });
});

// Clear cache periodic (la fiecare 30 secunde)
setInterval(() => {
    const now = Date.now();
    if (messageCache.data && (now - messageCache.timestamp) > 30000) {
        console.log('🧹 Clearing old cache');
        messageCache = { data: null, timestamp: 0 };
    }
}, 30000);

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('👋 SIGTERM received, shutting down gracefully');
    process.exit(0);
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`
╔═══════════════════════════════════════════╗
║   🚀 Discord-Roblox Proxy Server         ║
║   📡 Running on port ${PORT}           ║
║   🌐 Platform: Render.com                ║
╚═══════════════════════════════════════════╝
    `);
    console.log('📋 Configuration:');
    console.log(`   Channel ID: ${1435298912184434778}`);
    console.log(`   Token Configured: ${CONFIG.DISCORD_BOT_TOKEN !== '1448593021288579185'}`);
    console.log(`   Message Limit: ${CONFIG.MESSAGE_LIMIT}`);
    console.log(`   Cache Duration: ${CONFIG.CACHE_DURATION}ms`);
    console.log('\n✅ Server is ready!');
});

// Error handling
process.on('unhandledRejection', (error) => {
    console.error('❌ Unhandled rejection:', error);
});

process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught exception:', error);
    process.exit(1);
});