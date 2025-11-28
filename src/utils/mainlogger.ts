import pino, { Logger } from 'pino';

interface MemoryLogEntry {
  timestamp: string;
  level: string;
  message: string;
  data?: any;
}

class MemoryLogger {
  private errorLogs: string[] = [];
  private allLogs: MemoryLogEntry[] = [];
  private pinoLogger: Logger;
  private childName: string;

  constructor(childName: string = 'default') {
    this.childName = childName;
    
    // Create the base pino logger
    this.pinoLogger = pino({
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      },
      level: process.env.LOG_LEVEL || 'info',
    }).child({ module: childName });
  }

  private addToMemory(level: string, message: string, data?: any): void {
    const timestamp = new Date().toISOString();
    const logEntry: MemoryLogEntry = {
      timestamp,
      level,
      message,
      data
    };

    // Add to all logs
    this.allLogs.push(logEntry);

    // Add to error logs if it's an error
    if (level === 'error') {
      const errorString = data 
        ? `[${timestamp}] ERROR: ${message} - ${JSON.stringify(data)}`
        : `[${timestamp}] ERROR: ${message}`;
      this.errorLogs.push(errorString);
    }

    // Keep memory usage reasonable (keep last 1000 logs)
    if (this.allLogs.length > 1000) {
      this.allLogs.shift();
    }
    if (this.errorLogs.length > 500) {
      this.errorLogs.shift();
    }
  }

  // Pino-compatible logging methods
  debug(message: string): void;
  debug(data: any, message: string): void;
  debug(dataOrMessage: any, message?: string): void {
    if (typeof dataOrMessage === 'string') {
      this.pinoLogger.debug(dataOrMessage);
      this.addToMemory('debug', dataOrMessage);
    } else {
      this.pinoLogger.debug(dataOrMessage, message || '');
      this.addToMemory('debug', message || '', dataOrMessage);
    }
  }

  info(message: string): void;
  info(data: any, message: string): void;
  info(dataOrMessage: any, message?: string): void {
    if (typeof dataOrMessage === 'string') {
      this.pinoLogger.info(dataOrMessage);
      this.addToMemory('info', dataOrMessage);
    } else {
      this.pinoLogger.info(dataOrMessage, message || '');
      this.addToMemory('info', message || '', dataOrMessage);
    }
  }

  warn(message: string): void;
  warn(data: any, message: string): void;
  warn(dataOrMessage: any, message?: string): void {
    if (typeof dataOrMessage === 'string') {
      this.pinoLogger.warn(dataOrMessage);
      this.addToMemory('warn', dataOrMessage);
    } else {
      this.pinoLogger.warn(dataOrMessage, message || '');
      this.addToMemory('warn', message || '', dataOrMessage);
    }
  }

  error(message: string): void;
  error(data: any, message: string): void;
  error(dataOrMessage: any, message?: string): void {
    if (typeof dataOrMessage === 'string') {
      this.pinoLogger.error(dataOrMessage);
      this.addToMemory('error', dataOrMessage);
    } else {
      this.pinoLogger.error(dataOrMessage, message || '');
      this.addToMemory('error', message || '', dataOrMessage);
    }
  }

  fatal(message: string): void;
  fatal(data: any, message: string): void;
  fatal(dataOrMessage: any, message?: string): void {
    if (typeof dataOrMessage === 'string') {
      this.pinoLogger.fatal(dataOrMessage);
      this.addToMemory('fatal', dataOrMessage);
    } else {
      this.pinoLogger.fatal(dataOrMessage, message || '');
      this.addToMemory('fatal', message || '', dataOrMessage);
    }
  }

  // Memory management methods
  getErrorLogs(): string[] {
    return [...this.errorLogs]; // Return a copy
  }

  getAllLogs(): MemoryLogEntry[] {
    return [...this.allLogs]; // Return a copy
  }

  clearErrorLogs(): void {
    this.errorLogs = [];
  }

  clearAllLogs(): void {
    this.allLogs = [];
    this.errorLogs = [];
  }

  getLogCount(): { total: number; errors: number } {
    return {
      total: this.allLogs.length,
      errors: this.errorLogs.length
    };
  }

  // Get child logger (creates new instance with separate memory)
  child(options: { module?: string; [key: string]: any } | string): MemoryLogger {
    let childName: string;
    
    if (typeof options === 'string') {
      childName = `${this.childName}.${options}`;
    } else if (options.module) {
      childName = options.module;
    } else {
      childName = `${this.childName}.child`;
    }
    
    // Register the child logger in the registry
    return LoggerRegistry.getLogger(childName);
  }

  // Get the underlying pino logger if needed
  getPinoLogger(): Logger {
    return this.pinoLogger;
  }
}

// Global registry for managing multiple loggers
class LoggerRegistry {
  private static loggers: Map<string, MemoryLogger> = new Map();

  static getLogger(name: string = 'default'): MemoryLogger {
    if (!this.loggers.has(name)) {
      this.loggers.set(name, new MemoryLogger(name));
    }
    return this.loggers.get(name)!;
  }

  static getAllLoggers(): Map<string, MemoryLogger> {
    return new Map(this.loggers);
  }

  static clearAllLoggers(): void {
    this.loggers.forEach(logger => logger.clearAllLogs());
  }

  static getLoggerStats(): { [key: string]: { total: number; errors: number } } {
    const stats: { [key: string]: { total: number; errors: number } } = {};
    this.loggers.forEach((logger, name) => {
      stats[name] = logger.getLogCount();
    });
    return stats;
  }
}

// Create and export the default logger
export const logger = LoggerRegistry.getLogger('default');

// Export the class and registry for advanced usage
export { MemoryLogger, LoggerRegistry };

// For backward compatibility, export as 'log'
export const log = logger;