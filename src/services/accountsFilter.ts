import { SimpleFinnResponse, Account, Transaction } from '../types/simplefin.js';

interface FilterParams {
    'start-date'?: string;
    'end-date'?: string;
    'pending'?: string;
    'account'?: string | string[];
    'balances-only'?: string;
}

export function filterAccountsResponse(baseResponse: SimpleFinnResponse, params: FilterParams): SimpleFinnResponse {
    // Start with the base response structure
    let filteredResponse: SimpleFinnResponse = {
        errors: [...baseResponse.errors], // Keep original errors
        accounts: [...baseResponse.accounts]
    };
    
    // Filter by account ID(s) if specified
    if (params.account) {
        const accountIds = Array.isArray(params.account) ? params.account : [params.account];
        filteredResponse.accounts = filteredResponse.accounts.filter(account => 
            accountIds.includes(account.id)
        );
    }
    
    // Process each account
    filteredResponse.accounts = filteredResponse.accounts.map(account => {
        let filteredAccount: Account = { ...account };
        
        // If balances-only=1, remove transactions
        if (params['balances-only'] === '1') {
            filteredAccount.transactions = [];
            return filteredAccount;
        }
        
        // Filter transactions by date range (if transactions exist)
        if (account.transactions) {
            let filteredTransactions = [...account.transactions];
            
            // Filter by start-date (on or after)
            if (params['start-date']) {
                const startDate = parseInt(params['start-date']);
                if (!isNaN(startDate)) {
                    filteredTransactions = filteredTransactions.filter(tx => 
                        tx.posted >= startDate
                    );
                }
            }
            
            // Filter by end-date (before, but not on)
            if (params['end-date']) {
                const endDate = parseInt(params['end-date']);
                if (!isNaN(endDate)) {
                    filteredTransactions = filteredTransactions.filter(tx => 
                        tx.posted < endDate
                    );
                }
            }
            
            // Handle pending transactions
            if (params.pending !== '1') {
                // By default, exclude pending transactions
                filteredTransactions = filteredTransactions.filter(tx => !tx.pending);
            }
            
            filteredAccount.transactions = filteredTransactions;
        }
        
        return filteredAccount;
    });
    
    return filteredResponse;
}