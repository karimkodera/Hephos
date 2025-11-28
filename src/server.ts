import express, { Request, Response } from 'express';
import https from 'https';
import fs from 'fs';
import dotenv from 'dotenv';
import { initializeAuth, requireAuth, requireApiRole } from './auth/middleware.js';
import { initializeDatabase, User } from './database/config.js';
import authRoutes from './auth/routes.js';
import adminRoutes from './auth/admin.js';
import { filterAccountsResponse } from './services/accountsFilter.js';
import { SimpleFinnResponse } from './types/simplefin.js';
import { ModuleManager } from './services/module-system/index.js';
import { logger } from './utils/mainlogger.js';

// Create logger for server
const log = logger.child({ module: 'Server' });

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5007;

// Module Manager instance
let moduleManager: ModuleManager;

// Cache variables for SimpleFin data
let cachedSimpleFinData: SimpleFinnResponse | null = null;
let lastDataFetchTime: Date | null = null;

// Cache duration in milliseconds (6 hours = 6 * 60 * 60 * 1000)
const CACHE_DURATION_MS = 6 * 60 * 60 * 1000;

// Initialize Module Manager
async function initializeModuleManager(): Promise<void> {
    try {
        log.info('Initializing Module Manager...');
        log.info(`Current working directory: ${process.cwd()}`);
        
        // Path to compiled modules in dist/retrievers
        moduleManager = new ModuleManager('./dist/retrievers');
        
        // Load all modules
        await moduleManager.loadModules();
        
        // Configure HSBC Egypt module with credentials from environment
        if (moduleManager.hasModule('hsbc-egypt')) {
            const hsbcConfig = {
                username: process.env.HSBC_USERNAME || '',
                password: process.env.HSBC_PASSWORD || '',
                secretAnswer: process.env.HSBC_SECRET_ANSWER || ''
            };
            
            // Only set config if credentials are provided
            if (hsbcConfig.username && hsbcConfig.password && hsbcConfig.secretAnswer) {
                moduleManager.setConfig('hsbc-egypt', hsbcConfig);
                log.info('HSBC Egypt module configured with environment credentials');
            } else {
                log.warn('HSBC Egypt credentials not found in environment, will use saved credentials');
            }
        }
        
        log.info(`Module Manager initialized with ${moduleManager.getModuleCount()} modules`);
    } catch (error) {
        log.error({ error }, 'Failed to initialize Module Manager');
        throw error;
    }
}

// Initialize database
try {
    initializeDatabase();
    log.info('Database initialized successfully');
} catch (error) {
    log.error({ error }, 'Failed to initialize database');
    process.exit(1);
}

// Middleware
app.use(express.json());

// Initialize authentication
initializeAuth(app);

// Routes
app.use(authRoutes);
app.use('/admin', adminRoutes);

// Helper function to check if cache is still valid
function isCacheValid(): boolean {
    if (!lastDataFetchTime || !cachedSimpleFinData || cachedSimpleFinData.errors.length !== 0) {
        return false;
    }
    
    const now = new Date();
    const timeDifference = now.getTime() - lastDataFetchTime.getTime();
    
    return timeDifference < CACHE_DURATION_MS;
}

// Get SimpleFin data with caching
async function getSimpleFinData(): Promise<SimpleFinnResponse> {
    // Check if we have valid cached data
    if (isCacheValid()) {
        log.info('Using cached SimpleFin data');
        return cachedSimpleFinData!;
    }
    
    log.info('Fetching fresh SimpleFin data');
    
    try {
        // Get accounts from HSBC Egypt module
        const result = await moduleManager.getAccounts('hsbc-egypt');
        
        // Cache the result and timestamp
        cachedSimpleFinData = result;
        lastDataFetchTime = new Date();
        
        log.info(`SimpleFin data cached at: ${lastDataFetchTime.toISOString()}`);
        
        return result;
    } catch (error) {
        log.error({ error }, 'Error fetching SimpleFin data');
        
        // If we have cached data but it's expired, return it anyway as fallback
        if (cachedSimpleFinData) {
            log.warn('Using expired cached data as fallback');
            return cachedSimpleFinData;
        }
        
        // Otherwise, throw the error
        throw error;
    }
}

// Function to manually clear cache (useful for testing/admin)
function clearSimpleFinCache(): void {
    cachedSimpleFinData = null;
    lastDataFetchTime = null;
    log.info('SimpleFin cache cleared');
}

// Function to get cache status
function getCacheStatus(): { hasCache: boolean; cacheAge: number | null; isValid: boolean } {
    return {
        hasCache: cachedSimpleFinData !== null,
        cacheAge: lastDataFetchTime ? Date.now() - lastDataFetchTime.getTime() : null,
        isValid: isCacheValid()
    };
}

// SimpleFin accounts endpoint - requires API role
app.get('/accounts', requireAuth, requireApiRole, async (req: Request, res: Response) => {
    try {
        const user = req.user as User;
        log.info({ username: user?.username, query: req.query }, 'Accounts endpoint accessed');
        
        // Check if user exists and has valid authentication
        if (!user) {
            return res.status(403).json({
                "errors": ["Authentication failed. Credentials are incorrect or access has been revoked."]
            });
        }
        
        // Check if user has the required API role
        if (user.role !== 'api' && user.role !== 'admin') {
            return res.status(403).json({
                "errors": ["Authentication failed. User does not have API access role."]
            });
        }
        
        // Get SimpleFin data (with caching)
        const result = await getSimpleFinData();
        
        // Apply filters based on query parameters
        const filteredResponse = filterAccountsResponse(result, req.query);
        log.debug({ accountCount: filteredResponse.accounts.length, errorCount: filteredResponse.errors.length }, 'Returning filtered response');
        
        // 200 - Successful response
        res.status(200).json(filteredResponse);
    } catch (error) {
        log.error({ error }, 'Error in accounts endpoint');
        // 403 - Authentication/authorization error
        res.status(403).json({
            "errors": ["Authentication failed. An error occurred while processing the request."]
        });
    }
});

// Admin endpoint to get all modules info
app.get('/admin/modules', requireAuth, requireApiRole, async (req: Request, res: Response) => {
    try {
        const user = req.user as User;
        
        if (user.role !== 'admin') {
            return res.status(403).json({
                "errors": ["Admin access required."]
            });
        }
        
        const modules = moduleManager.getAllModuleInfo();
        
        res.status(200).json({
            modules,
            totalCount: moduleManager.getModuleCount(),
            initializedCount: moduleManager.getInitializedModuleCount()
        });
    } catch (error) {
        log.error({ error }, 'Error getting modules info');
        res.status(500).json({
            "errors": ["Failed to get modules info."]
        });
    }
});

// Admin endpoint to reload a specific module
app.post('/admin/modules/:moduleId/reload', requireAuth, requireApiRole, async (req: Request, res: Response) => {
    try {
        const user = req.user as User;
        
        if (user.role !== 'admin') {
            return res.status(403).json({
                "errors": ["Admin access required."]
            });
        }
        
        const { moduleId } = req.params;
        
        log.info({ moduleId }, 'Reloading module');
        await moduleManager.reloadModule(moduleId);
        
        // Clear cache after reload
        clearSimpleFinCache();
        
        res.status(200).json({
            "message": `Module ${moduleId} reloaded successfully`
        });
    } catch (error) {
        log.error({ error }, 'Error reloading module');
        res.status(500).json({
            "errors": [`Failed to reload module: ${(error as Error).message}`]
        });
    }
});

// Admin endpoint to clear cache
app.post('/admin/clear-cache', requireAuth, requireApiRole, async (req: Request, res: Response) => {
    try {
        const user = req.user as User;
        
        if (user.role !== 'admin') {
            return res.status(403).json({
                "errors": ["Admin access required."]
            });
        }
        
        clearSimpleFinCache();
        
        res.status(200).json({
            "message": "Cache cleared successfully"
        });
    } catch (error) {
        log.error({ error }, 'Error clearing cache');
        res.status(500).json({
            "errors": ["Failed to clear cache."]
        });
    }
});

// Admin endpoint to check cache status
app.get('/admin/cache-status', requireAuth, requireApiRole, async (req: Request, res: Response) => {
    try {
        const user = req.user as User;
        
        if (user.role !== 'admin') {
            return res.status(403).json({
                "errors": ["Admin access required."]
            });
        }
        
        const cacheStatus = getCacheStatus();
        
        res.status(200).json({
            ...cacheStatus,
            cacheAgeMinutes: cacheStatus.cacheAge ? Math.floor(cacheStatus.cacheAge / (1000 * 60)) : null,
            lastFetchTime: lastDataFetchTime?.toISOString() || null
        });
    } catch (error) {
        log.error({ error }, 'Error getting cache status');
        res.status(500).json({
            "errors": ["Failed to get cache status."]
        });
    }
});

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
    res.json({ 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        modules: {
            total: moduleManager?.getModuleCount() || 0,
            initialized: moduleManager?.getInitializedModuleCount() || 0
        }
    });
});

// HTTPS server setup
const options = {
    key: fs.readFileSync('./certs/key.pem'),
    cert: fs.readFileSync('./certs/cert.pem')
};

// Initialize modules and start server
async function startServer() {
    try {
        // Initialize module manager first
        await initializeModuleManager();
        
        // Start HTTPS server
        https.createServer(options, app).listen(PORT, () => {
            log.info(`HTTPS server listening on port ${PORT}`);
            log.info(`Loaded ${moduleManager.getModuleCount()} modules`);
        });
    } catch (error) {
        log.error({ error }, 'Failed to start server');
        process.exit(1);
    }
}

// Graceful shutdown
process.on('SIGINT', async () => {
    log.info('Received SIGINT, shutting down gracefully...');
    try {
        if (moduleManager) {
            await moduleManager.shutdownAll();
        }
        log.info('All modules shut down successfully');
        process.exit(0);
    } catch (error) {
        log.error({ error }, 'Error during shutdown');
        process.exit(1);
    }
});

process.on('SIGTERM', async () => {
    log.info('Received SIGTERM, shutting down gracefully...');
    try {
        if (moduleManager) {
            await moduleManager.shutdownAll();
        }
        log.info('All modules shut down successfully');
        process.exit(0);
    } catch (error) {
        log.error({ error }, 'Error during shutdown');
        process.exit(1);
    }
});

// Start the server
startServer();