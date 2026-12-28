const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = process.env.PORT || 3010;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

/**
 * In-Memory Live Host Rooms Store
 * Keyed by 6-character uppercase room code (e.g., "GOW742")
 */
const rooms = new Map();

function getLocalLanIp() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name] || []) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return 'localhost';
}

function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return rooms.has(code) ? generateRoomCode() : code;
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...extraHeaders
    });
    res.end(JSON.stringify(payload));
}

function parseCookies(req) {
    const list = {};
    const cookieHeader = req.headers.cookie;
    if (!cookieHeader) return list;
    cookieHeader.split(';').forEach(cookie => {
        const parts = cookie.split('=');
        const key = parts.shift().trim();
        const val = decodeURIComponent(parts.join('='));
        if (key) list[key] = val;
    });
    return list;
}

/**
 * Normalizes a participant name for anti-cheat duplicate comparison:
 * strips accents/diacritics, removes invisible characters, punctuation, and spaces,
 * so "Alex!", "A l e x", "a.l.e.x", and "Álex" all normalize to "alex".
 */
function normalizeNameForAntiCheat(name) {
    return String(name || '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

/**
 * Computes a server-side hardware/network signature from client IP + User-Agent + Device Info
 */
function getDeviceNetworkHash(req, bodyDeviceFp = '') {
    const forwarded = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const remoteIp = forwarded || req.socket.remoteAddress || 'unknown-ip';
    const ua = req.headers['user-agent'] || 'unknown-ua';
    return crypto
        .createHash('sha256')
        .update(`${remoteIp}|${ua}|${bodyDeviceFp}`)
        .digest('hex')
        .slice(0, 24);
}

function parseDeviceInfo(uaString) {
    const ua = String(uaString || '');
    if (!ua) return 'Unknown Device';

    let device = 'Desktop';
    if (/iPhone/i.test(ua)) device = 'iPhone';
    else if (/iPad/i.test(ua)) device = 'iPad';
    else if (/Android/i.test(ua)) {
        const match = ua.match(/Android\s+[^;)]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
        device = match && match[1] ? `Android (${match[1].trim()})` : 'Android Phone';
    } else if (/Macintosh|Mac OS X/i.test(ua)) device = 'Mac';
    else if (/Windows/i.test(ua)) device = 'Windows PC';
    else if (/Linux/i.test(ua)) device = 'Linux PC';

    let browser = '';
    if (/Edg\//i.test(ua)) browser = 'Edge';
    else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
    else if (/Chrome|CriOS/i.test(ua)) browser = 'Chrome';
    else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
    else if (/Safari/i.test(ua)) browser = 'Safari';

    return browser ? `${device} · ${browser}` : device;
}

function parseJsonBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk;
            if (body.length > 64 * 1024) {
                req.destroy();
                reject(new Error('Payload too large'));
            }
        });
        req.on('end', () => {
            if (!body) return resolve({});
            try {
                resolve(JSON.parse(body));
            } catch (e) {
                reject(e);
            }
        });
        req.on('error', reject);
    });
}

function broadcastToRoom(room, eventName, data) {
    const msg = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const clientRes of room.clients) {
        try {
            clientRes.write(msg);
        } catch (e) {
            room.clients.delete(clientRes);
        }
    }
}

function getRoomPublicState(room) {
    return {
        code: room.code,
        isOpen: room.isOpen,
        strictOnePerDevice: room.strictOnePerDevice !== false,
        participants: room.participants.map(p => ({
            id: p.id,
            name: p.name,
            email: p.email || '',
            phone: p.phone || '',
            device: p.device || '',
            ip: p.ip || '',
            joinedAt: p.joinedAt
        })),
        status: room.status,
        lastWinner: room.lastWinner,
        createdAt: room.createdAt
    };
}

const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;

    // 1. Network Info Endpoint (returns LAN IP & Port so QR codes work on phones)
    if (pathname === '/api/network-info' && req.method === 'GET') {
        const lanIp = getLocalLanIp();
        return sendJson(res, 200, {
            lanIp,
            port: PORT,
            suggestedOrigin: `http://${lanIp}:${PORT}`
        });
    }

    // 1b. User Feedback Endpoint (saves submissions to data/feedback.json)
    if (pathname === '/api/feedback' && req.method === 'POST') {
        try {
            const body = await parseJsonBody(req);
            const message = String(body.message || '').trim().slice(0, 2000);
            if (!message) {
                return sendJson(res, 400, { error: 'Feedback message is required.' });
            }

            const ratingNum = Number(body.rating);
            const rating = Number.isInteger(ratingNum) && ratingNum >= 1 && ratingNum <= 5 ? ratingNum : null;
            const allowedCategories = ['general', 'bug', 'feature'];
            const category = allowedCategories.includes(body.category) ? body.category : 'general';
            const contact = String(body.contact || '').trim().slice(0, 120);

            const dataDir = path.join(__dirname, 'data');
            const feedbackFile = path.join(dataDir, 'feedback.json');
            fs.mkdirSync(dataDir, { recursive: true });

            let entries = [];
            if (fs.existsSync(feedbackFile)) {
                try {
                    const raw = fs.readFileSync(feedbackFile, 'utf8');
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed)) entries = parsed;
                } catch {
                    entries = [];
                }
            }

            const entry = {
                id: crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(8).toString('hex'),
                timestamp: new Date().toISOString(),
                rating,
                category,
                message,
                ...(contact ? { contact } : {})
            };

            entries.push(entry);
            fs.writeFileSync(feedbackFile, JSON.stringify(entries, null, 2), 'utf8');

            return sendJson(res, 201, { ok: true, id: entry.id });
        } catch (err) {
            return sendJson(res, 400, { error: 'Invalid feedback payload.' });
        }
    }

    // 2. Create or Resume a Live Room (Host)
    if (pathname === '/api/rooms' && req.method === 'POST') {
        try {
            const body = await parseJsonBody(req);
            const requestedCode = body.code ? String(body.code).toUpperCase().trim() : '';

            if (requestedCode && rooms.has(requestedCode)) {
                const existing = rooms.get(requestedCode);
                if (!body.hostToken || existing.hostToken === body.hostToken) {
                    return sendJson(res, 200, {
                        ...getRoomPublicState(existing),
                        hostToken: existing.hostToken
                    });
                }
            }

            const code = generateRoomCode();
            const hostToken = crypto.randomBytes(16).toString('hex');
            const room = {
                code,
                hostToken,
                isOpen: true,
                strictOnePerDevice: true,
                participants: [],
                status: 'waiting', // 'waiting' | 'spinning' | 'winner'
                lastWinner: null,
                createdAt: Date.now(),
                clients: new Set()
            };
            rooms.set(code, room);

            return sendJson(res, 201, {
                ...getRoomPublicState(room),
                hostToken
            });
        } catch (err) {
            return sendJson(res, 400, { error: 'Invalid request body' });
        }
    }

    // 3. Room-Specific Endpoints: /api/rooms/:code[...]
    const roomMatch = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{4,10})(?:\/([a-z-]+))?$/);
    if (roomMatch) {
        const code = roomMatch[1].toUpperCase();
        const action = roomMatch[2] || '';
        const room = rooms.get(code);

        if (!room) {
            return sendJson(res, 404, { error: 'Room not found or expired.' });
        }

        // GET /api/rooms/:code — Get current room state (plus caller's existing entry if already joined in another tab)
        if (!action && req.method === 'GET') {
            const cookies = parseCookies(req);
            const cookieToken = cookies[`gow_p_${code}`] || '';
            const queryCid = parsedUrl.searchParams.get('cid') || '';

            const myEntry = (room.strictOnePerDevice !== false)
                ? room.participants.find(p =>
                    (cookieToken && p.cookieToken === cookieToken) ||
                    (queryCid && p.clientId === queryCid)
                )
                : null;

            return sendJson(res, 200, {
                ...getRoomPublicState(room),
                myParticipant: myEntry ? { id: myEntry.id, name: myEntry.name, joinedAt: myEntry.joinedAt } : null
            });
        }

        // GET /api/rooms/:code/events — Server-Sent Events (SSE) stream for real-time updates
        if (action === 'events' && req.method === 'GET') {
            res.writeHead(200, {
                'Content-Type': 'text/event-stream; charset=utf-8',
                'Cache-Control': 'no-cache, no-transform',
                'Connection': 'keep-alive',
                'Access-Control-Allow-Origin': '*'
            });

            res.write(`event: room_state\ndata: ${JSON.stringify(getRoomPublicState(room))}\n\n`);
            room.clients.add(res);

            const keepAlive = setInterval(() => {
                try {
                    res.write(': ping\n\n');
                } catch (e) {
                    clearInterval(keepAlive);
                    room.clients.delete(res);
                }
            }, 20000);

            req.on('close', () => {
                clearInterval(keepAlive);
                room.clients.delete(res);
            });
            return;
        }

        // POST /api/rooms/:code/join — Participant submits their name via QR code page (with Anti-Cheat & Multi-Tab Lock)
        if (action === 'join' && req.method === 'POST') {
            try {
                if (!room.isOpen) {
                    return sendJson(res, 403, { error: 'This room is currently locked by the host.' });
                }

                const body = await parseJsonBody(req);
                const rawName = String(body.name || '')
                    .replace(/[\u200B-\u200D\uFEFF]/g, '') // Strip zero-width invisible characters
                    .trim()
                    .replace(/\s+/g, ' ')
                    .slice(0, 40);
                const clientId = String(body.clientId || '').trim().slice(0, 64);
                const email = String(body.email || '').trim().slice(0, 80);
                const phone = String(body.phone || '').trim().slice(0, 24);
                const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
                const device = parseDeviceInfo(req.headers['user-agent']);
                const deviceFp = String(body.deviceFp || '').trim().slice(0, 128);
                const normalizedNewName = normalizeNameForAntiCheat(rawName);

                if (!rawName || normalizedNewName.length < 1) {
                    return sendJson(res, 400, { error: 'Please enter a valid display name.' });
                }

                const cookies = parseCookies(req);
                let cookieToken = cookies[`gow_p_${code}`];

                // 1. Anti-Multi-Tab Check: only block if the SAME browser profile (cookie or clientId) already joined in another tab
                const existingEntry = (room.strictOnePerDevice !== false)
                    ? room.participants.find(p =>
                        (cookieToken && p.cookieToken === cookieToken) ||
                        (clientId && p.clientId === clientId)
                    )
                    : null;

                if (existingEntry) {
                    if (body.allowRename !== true) {
                        return sendJson(res, 409, {
                            error: `You already joined in another tab as "${existingEntry.name}". Multiple tabs are not allowed!`,
                            alreadyJoined: true,
                            participant: { id: existingEntry.id, name: existingEntry.name, joinedAt: existingEntry.joinedAt },
                            room: getRoomPublicState(room)
                        });
                    }
                }

                // 2. Anti-Cheat Fuzzy Duplicate Name Check (blocks "Alex", "alex", "A l e x", "Alex!", etc.)
                const duplicateName = room.participants.find(p =>
                    (!existingEntry || p.id !== existingEntry.id) &&
                    (p.name.toLowerCase() === rawName.toLowerCase() || p.normalizedName === normalizedNewName)
                );
                if (duplicateName) {
                    return sendJson(res, 409, {
                        error: `"${duplicateName.name}" is already on the wheel! Duplicate or lookalike names are blocked.`
                    });
                }

                if (!cookieToken) {
                    cookieToken = crypto.randomBytes(16).toString('hex');
                }
                const cookieHeader = {
                    'Set-Cookie': `gow_p_${code}=${encodeURIComponent(cookieToken)}; Path=/; Max-Age=86400; SameSite=Lax; HttpOnly`
                };

                const participant = {
                    id: crypto.randomBytes(6).toString('hex'),
                    name: rawName,
                    normalizedName: normalizedNewName,
                    email,
                    phone,
                    device,
                    ip,
                    clientId: clientId || null,
                    cookieToken,
                    joinedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                };
                room.participants.push(participant);

                broadcastToRoom(room, 'participant_joined', {
                    participant: { id: participant.id, name: participant.name, joinedAt: participant.joinedAt },
                    room: getRoomPublicState(room)
                });

                return sendJson(res, 201, {
                    participant: { id: participant.id, name: participant.name, joinedAt: participant.joinedAt },
                    room: getRoomPublicState(room)
                }, cookieHeader);
            } catch (e) {
                return sendJson(res, 400, { error: 'Invalid join request.' });
            }
        }

        // POST /api/rooms/:code/state — Host updates room status (open/locked, strictOnePerDevice, spinning, winner, or clear)
        if (action === 'state' && req.method === 'POST') {
            try {
                const body = await parseJsonBody(req);
                if (typeof body.isOpen === 'boolean') {
                    room.isOpen = body.isOpen;
                }
                if (typeof body.strictOnePerDevice === 'boolean') {
                    room.strictOnePerDevice = body.strictOnePerDevice;
                }
                if (body.status) {
                    room.status = body.status;
                }
                if (body.lastWinner !== undefined) {
                    room.lastWinner = body.lastWinner;
                }
                if (body.clearParticipants === true) {
                    room.participants = [];
                    room.lastWinner = null;
                    room.status = 'waiting';
                }
                if (body.removeParticipantName) {
                    const target = String(body.removeParticipantName).toLowerCase();
                    room.participants = room.participants.filter(p => p.name.toLowerCase() !== target);
                }

                broadcastToRoom(room, 'room_state', getRoomPublicState(room));
                return sendJson(res, 200, getRoomPublicState(room));
            } catch (e) {
                return sendJson(res, 400, { error: 'Invalid state update.' });
            }
        }
    }

    // 4. Static File Serving (/join routes to join.html)
    let reqPath = pathname === '/' ? '/index.html' : pathname;
    if (reqPath === '/join' || reqPath === '/join/') {
        reqPath = '/join.html';
    }

    const safePath = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, '');
    const filePath = path.join(PUBLIC_DIR, safePath);

    if (!filePath.startsWith(PUBLIC_DIR)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('403 Forbidden');
        return;
    }

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        const isStaticAsset = reqPath.startsWith('/vendor/') || reqPath.startsWith('/images/');
        res.writeHead(200, {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
            'Cache-Control': isStaticAsset ? 'public, max-age=86400' : 'no-cache'
        });
        res.end(data);
    });
});

server.listen(PORT, () => {
    const lanIp = getLocalLanIp();
    console.log(`Game of Wheel web app running at:`);
    console.log(`  Local:   http://localhost:${PORT}`);
    console.log(`  Network: http://${lanIp}:${PORT}`);
});
