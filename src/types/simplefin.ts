// Represents a financial organization (bank or institution)
export interface Organization {
  domain?: string;           // Domain name of the financial institution (recommended as globally unique)
  name?: string;             // Human-friendly name of the financial institution
  'sfin-url' : string;        // Root URL of the organization's SimpleFIN Server (required)
  url?: string;              // Optional homepage URL of the financial institution
  id?: string;               // Optional internal ID (not guaranteed globally unique)
}

// Represents a transaction in an account
export interface Transaction {
  id: string;                // Unique ID for the transaction within the account
  posted: number;           // UNIX timestamp for when the transaction posted
  amount: string;           // Transaction amount; positive = deposit, negative = withdrawal
  description: string;      // Human-readable description of the transaction
  payee?: string;      // added for testing only
  transacted_at?: number;   // (Optional) UNIX timestamp when transaction occurred
  pending?: boolean;        // (Optional) True if the transaction has not yet posted
  extra?: Record<string, unknown>; // (Optional) Extra data not defined in the standard
}

// Represents an account and its details
export interface Account {
  org: Organization;                // Originating financial organization
  id: string;                       // Unique account ID (must not expose sensitive info)
  name: string;                     // Name identifying the account for the user
  currency: string;                 // ISO 4217 code or custom currency URL
  balance: string;                  // Account balance as of `balance-date`
  'available-balance'?: string;    // (Optional) Available balance at same timestamp
  'balance-date': number;          // UNIX timestamp when balance was last updated
  transactions?: Transaction[];    // (Optional) List of transactions ordered by post date
  extra?: Record<string, unknown>; // (Optional) Extra data not defined in the standard
}

// Represents metadata for custom currencies
export interface CustomCurrency {
  name: string; // Human-readable name of the currency
  abbr: string; // Short name or abbreviation (e.g., "miles")
}

// SimpleFin API Response
export interface SimpleFinnResponse {
  errors: string[];
  accounts: Account[];
}