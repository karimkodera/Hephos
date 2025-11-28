import { IModule, ModuleInfo, Requirement, SimpleFinnResponse } from './types.js';

export abstract class BaseModule implements IModule {
  protected config: Record<string, any> = {};

  abstract getModuleInfo(): ModuleInfo;
  abstract getRequirements(): Requirement[];
  abstract init(config?: Record<string, any>): Promise<void>;
  abstract exit(): Promise<void>;
  
  // Optional: Module can implement getAccounts OR getSymbols (or both)
  getAccounts?(): SimpleFinnResponse;
  getSymbols?(): Promise<any[] | string[]>;

  /**
   * Validate configuration against requirements
   */
  protected validateConfig(config: Record<string, any>): { valid: boolean; errors: string[] } {
    const requirements = this.getRequirements();
    const errors: string[] = [];

    for (const req of requirements) {
      const value = config[req.reference];

      // Check if required field is missing
      if (value === undefined || value === null || value === '') {
        errors.push(`Missing required field: ${req.reference}`);
        continue;
      }

      // Run custom validation if provided
      if (req.validation) {
        const validationResult = req.validation(value);
        if (validationResult !== true) {
          const errorMsg = typeof validationResult === 'string' 
            ? validationResult 
            : `Invalid value for ${req.reference}`;
          errors.push(errorMsg);
        }
      }

      // Type-specific validation
      if (req.type === 'checkbox' && typeof value !== 'boolean') {
        errors.push(`${req.reference} must be a boolean`);
      }

      if (req.type === 'combo' && req.values) {
        const validValues = req.values.map(v => v.value);
        if (!validValues.includes(value)) {
          errors.push(`${req.reference} must be one of: ${validValues.join(', ')}`);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Get sanitized requirements (without validation functions for serialization)
   */
  getSerializableRequirements(): Omit<Requirement, 'validation'>[] {
    return this.getRequirements().map(req => {
      const { validation, ...rest } = req;
      return rest;
    });
  }
}
