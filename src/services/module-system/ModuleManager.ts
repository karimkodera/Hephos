import * as fs from 'fs/promises';
import * as path from 'path';
import {
  IModule,
  LoadedModule,
  ModuleInfo,
  ModuleInfoWithStatus,
  Requirement,
  SimpleFinnResponse
} from './types.js';
import { log } from './logger.js';

export class ModuleManager {
  private modulesDirectory: string;
  private modules: Map<string, LoadedModule>;
  private configs: Map<string, Record<string, any>>;

  constructor(modulesDirectory: string = './src/retrievers') {
    this.modulesDirectory = modulesDirectory;
    this.modules = new Map<string, LoadedModule>();
    this.configs = new Map<string, Record<string, any>>();
  }

  /**
   * Load all modules from the modules directory
   * Each module should be in its own directory with an app.ts file
   */
  async loadModules(): Promise<Map<string, LoadedModule>> {
    try {
      const entries = await fs.readdir(this.modulesDirectory, { withFileTypes: true });
      const directories = entries.filter(entry => entry.isDirectory());
      
      for (const dir of directories) {
        await this.loadModule(dir.name);
      }
      
      log.info(`Loaded ${this.modules.size} modules`);
      return this.modules;
    } catch (error) {
      log.error({ 
        error: error instanceof Error ? { message: error.message, stack: error.stack } : error 
      }, 'Error loading modules');
      console.error('Error loading modules:', error);
      throw error;
    }
  }

  /**
   * Load a single module from a directory
   * Looks for app.ts in the module directory
   */
  async loadModule(directoryName: string): Promise<void> {
    try {
      const modulePath = path.join(process.cwd(), this.modulesDirectory, directoryName, 'app.js');
      
      // Check if app.js exists (compiled from app.ts)
      try {
        await fs.access(modulePath);
      } catch {
        log.warn(`Module ${directoryName} does not have app.js, skipping...`);
        return;
      }

      const moduleExport = await import(modulePath);
      
      // Handle both default and named exports
      const ModuleClass = moduleExport.default || moduleExport;
      
      if (typeof ModuleClass !== 'function') {
        throw new Error(`Module ${directoryName}/app.js does not export a class`);
      }

      const moduleInstance: IModule = new ModuleClass();

      // Validate required functions
      this.validateModule(moduleInstance, directoryName);

      // Get module info
      const moduleInfo: ModuleInfo = moduleInstance.getModuleInfo();
      const requirements: Requirement[] = moduleInstance.getRequirements();
      
      this.modules.set(moduleInfo.id, {
        instance: moduleInstance,
        info: moduleInfo,
        requirements: requirements,
        directoryName: directoryName,
        initialized: false
      });

      console.log(`✓ Loaded module: ${moduleInfo.name} (${directoryName})`);
    } catch (error) {
      log.error({ 
        error: error instanceof Error ? { message: error.message, stack: error.stack } : error, 
        directoryName 
      }, `✗ Error loading module ${directoryName}`);
      // Don't throw - continue loading other modules
      console.error(`Failed to load module ${directoryName}:`, error);
    }
  }

  /**
   * Validate that a module has all required functions
   */
  private validateModule(moduleInstance: any, directoryName: string): void {
    const requiredFunctions: (keyof IModule)[] = [
      'getModuleInfo',
      'getRequirements',
      'init',
      'exit'
    ];

    const missingFunctions: string[] = [];

    for (const funcName of requiredFunctions) {
      if (typeof moduleInstance[funcName] !== 'function') {
        missingFunctions.push(funcName);
      }
    }

    if (missingFunctions.length > 0) {
      throw new Error(
        `Module ${directoryName}/app.js is missing required functions: ${missingFunctions.join(', ')}`
      );
    }

    // Check that module implements at least one of getAccounts or getSymbols
    const hasGetAccounts = typeof moduleInstance.getAccounts === 'function';
    const hasGetSymbols = typeof moduleInstance.getSymbols === 'function';

    if (!hasGetAccounts && !hasGetSymbols) {
      throw new Error(
        `Module ${directoryName}/app.js must implement at least one of: getAccounts, getSymbols`
      );
    }
  }

  /**
   * Get requirements for a specific module
   */
  getRequirements(moduleId: string): Requirement[] {
    const module = this.modules.get(moduleId);
    
    if (!module) {
      throw new Error(`Module ${moduleId} not found`);
    }

    return module.requirements;
  }

  /**
   * Get serializable requirements (without validation functions)
   */
  getSerializableRequirements(moduleId: string): Omit<Requirement, 'validation'>[] {
    const module = this.modules.get(moduleId);
    
    if (!module) {
      throw new Error(`Module ${moduleId} not found`);
    }

    return module.requirements.map(req => {
      const { validation, ...rest } = req;
      return rest;
    });
  }

  /**
   * Set configuration for a module
   */
  setConfig(moduleId: string, config: Record<string, any>): void {
    const module = this.modules.get(moduleId);
    
    if (!module) {
      throw new Error(`Module ${moduleId} not found`);
    }

    this.configs.set(moduleId, config);
  }

  /**
   * Get configuration for a module
   */
  getConfig(moduleId: string): Record<string, any> | undefined {
    return this.configs.get(moduleId);
  }

  /**
   * Initialize all modules
   */
  async initializeAll(): Promise<PromiseSettledResult<void>[]> {
    const initPromises: Promise<void>[] = [];
    
    for (const [id] of this.modules) {
      const module = this.modules.get(id)!;
      if (!module.initialized) {
        initPromises.push(this.initializeModule(id));
      }
    }

    return Promise.allSettled(initPromises);
  }

  /**
   * Initialize a specific module
   */
  async initializeModule(moduleId: string, config?: Record<string, any>): Promise<void> {
    const module = this.modules.get(moduleId);
    
    if (!module) {
      throw new Error(`Module ${moduleId} not found`);
    }

    if (module.initialized) {
      log.info(`Module ${moduleId} already initialized`);
      return;
    }

    try {
      // Use provided config or stored config
      const moduleConfig = config || this.configs.get(moduleId);
      
      await module.instance.init(moduleConfig);
      module.initialized = true;
      log.info(`✓ Initialized module: ${module.info.name}`);
    } catch (error) {
      log.error({ error, moduleId }, `✗ Error initializing module ${moduleId}`);
      throw error;
    }
  }

  /**
   * Get a specific module instance
   */
  getModule(moduleId: string): IModule | null {
    const module = this.modules.get(moduleId);
    return module ? module.instance : null;
  }

  /**
   * Get all module information
   */
  getAllModuleInfo(): ModuleInfoWithStatus[] {
    const info: ModuleInfoWithStatus[] = [];
    for (const [id, module] of this.modules) {
      info.push({
        ...module.info,
        initialized: module.initialized,
        directory: module.directoryName,
        requirements: module.requirements
      });
    }
    return info;
  }

  /**
   * Get list of module IDs
   */
  getModuleIds(): string[] {
    return Array.from(this.modules.keys());
  }

  /**
   * Check if a module exists
   */
  hasModule(moduleId: string): boolean {
    return this.modules.has(moduleId);
  }

  /**
   * Check if a module is initialized
   */
  isModuleInitialized(moduleId: string): boolean {
    const module = this.modules.get(moduleId);
    return module ? module.initialized : false;
  }

  /**
   * Get accounts from a specific module
   */
  async getAccounts(moduleId: string): Promise<SimpleFinnResponse> {
    const module = this.modules.get(moduleId);
    
    if (!module) {
      throw new Error(`Module ${moduleId} not found`);
    }

    if (!module.instance.getAccounts) {
      throw new Error(`Module ${moduleId} does not implement getAccounts()`);
    }

    if (!module.initialized) {
      await this.initializeModule(moduleId);
    }

    return module.instance.getAccounts();
  }

  /**
   * Get symbols from a specific module
   */
  async getSymbols(moduleId: string): Promise<any[] | string[]> {
    const module = this.modules.get(moduleId);
    
    if (!module) {
      throw new Error(`Module ${moduleId} not found`);
    }

    if (!module.instance.getSymbols) {
      throw new Error(`Module ${moduleId} does not implement getSymbols()`);
    }

    if (!module.initialized) {
      await this.initializeModule(moduleId);
    }

    return module.instance.getSymbols();
  }

  /**
   * Get accounts from all modules that support it
   */
  async getAllAccounts(): Promise<Map<string, SimpleFinnResponse>> {
    const allAccounts = new Map<string, SimpleFinnResponse>();
    
    for (const [id, module] of this.modules) {
      // Skip modules that don't implement getAccounts
      if (!module.instance.getAccounts) {
        continue;
      }

      try {
        if (!module.initialized) {
          await this.initializeModule(id);
        }
        const accounts = module.instance.getAccounts();
        allAccounts.set(id, accounts);
      } catch (error) {
        log.error({ error, moduleId: id }, `Error getting accounts from module ${id}`);
      }
    }

    return allAccounts;
  }

  /**
   * Get symbols from all modules that support it
   */
  async getAllSymbols(): Promise<Map<string, any[] | string[]>> {
    const allSymbols = new Map<string, any[] | string[]>();
    
    for (const [id, module] of this.modules) {
      // Skip modules that don't implement getSymbols
      if (!module.instance.getSymbols) {
        continue;
      }

      try {
        if (!module.initialized) {
          await this.initializeModule(id);
        }
        const symbols = await module.instance.getSymbols();
        allSymbols.set(id, symbols);
      } catch (error) {
        log.error({ error, moduleId: id }, `Error getting symbols from module ${id}`);
      }
    }

    return allSymbols;
  }

  /**
   * Shutdown all modules
   */
  async shutdownAll(): Promise<PromiseSettledResult<void>[]> {
    const exitPromises: Promise<void>[] = [];
    
    for (const [id, module] of this.modules) {
      if (module.initialized) {
        exitPromises.push(this.shutdownModule(id));
      }
    }

    return Promise.allSettled(exitPromises);
  }

  /**
   * Shutdown a specific module
   */
  async shutdownModule(moduleId: string): Promise<void> {
    const module = this.modules.get(moduleId);
    
    if (!module) {
      throw new Error(`Module ${moduleId} not found`);
    }

    if (!module.initialized) {
      log.info(`Module ${moduleId} not initialized, skipping shutdown`);
      return;
    }

    try {
      await module.instance.exit();
      module.initialized = false;
      log.info(`✓ Shutdown module: ${module.info.name}`);
    } catch (error) {
      log.error({ error, moduleId }, `✗ Error shutting down module ${moduleId}`);
      throw error;
    }
  }

  /**
   * Reload a specific module
   */
  async reloadModule(moduleId: string): Promise<void> {
    const module = this.modules.get(moduleId);
    
    if (!module) {
      throw new Error(`Module ${moduleId} not found`);
    }

    if (module.initialized) {
      await this.shutdownModule(moduleId);
    }

    const directoryName = module.directoryName;
    this.modules.delete(moduleId);

    const modulePath = path.join(process.cwd(), this.modulesDirectory, directoryName, 'app.js');
    delete require.cache[require.resolve(modulePath)];

    await this.loadModule(directoryName);
  }

  /**
   * Get module count
   */
  getModuleCount(): number {
    return this.modules.size;
  }

  /**
   * Get initialized module count
   */
  getInitializedModuleCount(): number {
    let count = 0;
    for (const module of this.modules.values()) {
      if (module.initialized) count++;
    }
    return count;
  }
}
