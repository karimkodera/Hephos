export interface ModuleInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
}

export type RequirementType = 'text' | 'combo' | 'checkbox';

export interface ComboValue {
  label: string;
  value: string;
}

export interface Requirement {
  reference: string;
  secret: boolean;
  type: RequirementType;
  label?: string;
  description?: string;
  values?: ComboValue[]; // For combo type
  defaultValue?: string | boolean;
  validation?: (value: any) => boolean | string; // Returns true if valid, or error message
}

// SimpleFin Response type
export interface SimpleFinnResponse {
  errors: string[];
  accounts: any[];
}

export interface IModule {
  getModuleInfo(): ModuleInfo;
  getRequirements(): Requirement[];
  init(config?: Record<string, any>): Promise<void>;
  exit(): Promise<void>;
  // Module must implement at least one of these:
  getAccounts?(): SimpleFinnResponse;
  getSymbols?(): Promise<any[] | string[]>;
}

export interface LoadedModule {
  instance: IModule;
  info: ModuleInfo;
  requirements: Requirement[];
  directoryName: string;
  initialized: boolean;
}

export interface ModuleInfoWithStatus extends ModuleInfo {
  initialized: boolean;
  directory: string;
  requirements: Requirement[];
}
