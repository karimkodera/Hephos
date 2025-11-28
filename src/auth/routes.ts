import express, { Request, Response } from 'express';
import { generateToken, generateUsernamePasswd, isTokenValid, consumeToken } from './config.js';
import { requireAuth, requireAdminRole } from './middleware.js';
import { User } from '../database/config.js';

const router = express.Router();

// Create a new token (requires admin authentication)
router.get('/create', requireAuth, requireAdminRole, (req: Request, res: Response) => {
    try {
        const user = req.user as User;
        const token = generateToken(user.id);
        const baseUrl = process.env.BASE_URL || 'https://localhost';
        const url = `${baseUrl}/claim/${token}`;
        const encoded = Buffer.from(url).toString('base64');
        
        console.log(`Token created by user ${user.username}: ${token}`);
        console.log(`Encoded URL: ${encoded}`);
        
        res.send(encoded);
    } catch (error) {
        console.error('Error creating token:', error);
        res.status(500).json({ error: 'Failed to create token' });
    }
});

// Claim a token and get access URL
router.post('/claim/:token', async (req: Request, res: Response) => {
    try {
        console.log("Token claim attempt");
        const token = req.params.token;
        
        if (!token) {
            return res.status(403).json({ error: 'Missing token in URL' });
        }
        
        if (!isTokenValid(token)) {
            return res.status(403).json({ error: 'Token expired or invalid' });
        }
        
        // Generate credentials for this token
        const { username, password } = await generateUsernamePasswd(token);
        
        // Consume the token so it can't be reused
        consumeToken(token);
        
        // Create access URL with embedded credentials
        const baseUrl = process.env.BASE_URL || 'https://simplefin.thekoderas.com';
        const url = new URL(baseUrl);
        url.username = username;
        url.password = password;
        
        let accessUrl = url.toString();
        if (accessUrl.endsWith('/')) {
            accessUrl = accessUrl.slice(0, -1);
        }
        
        console.log(`Access URL generated: ${accessUrl}`);
        res.status(200).send(accessUrl);
    } catch (error) {
        console.error('Error claiming token:', error);
        res.status(403).json({ error: 'Failed to claim token' });
    }
});

export default router;