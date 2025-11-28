import { logger } from '../../utils/mainlogger.js';

// Create the child logger for Module System
const log = logger.child({ module: 'Module System' });

// Export it so other files can import it
export { log };
