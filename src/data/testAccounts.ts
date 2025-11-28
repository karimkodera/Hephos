import { SimpleFinnResponse } from '../types/simplefin.js';

export const testAccountsResponse: SimpleFinnResponse = {
    "errors": [],
    "accounts": [
        {
            "id": "2930002",
            "name": "Savings",
            "currency": "USD",
            "balance": "100.23",
            "available-balance": "75.23",
            "balance-date": 978366153,
            "transactions": [
                {
                    "id": "12394832938403",
                    "posted": 793090572, // 1995
                    "amount": "-33293.43",
                    "description": "Uncle Frank's Bait Shop"
                },
                {
                    "id": "12394832938404",
                    "posted": 1640995200, // Jan 1, 2022
                    "amount": "500.00",
                    "description": "Salary Deposit"
                },
                {
                    "id": "12394832938405",
                    "posted": 1672531200, // Jan 1, 2023
                    "amount": "-25.00",
                    "description": "Coffee Shop"
                },
                {
                    "id": "12394832938407",
                    "posted": 1704067200, // Jan 1, 2024
                    "amount": "1200.00",
                    "description": "Tax Refund"
                },
                {
                    "id": "12394832938408",
                    "posted": 1735689600, // Jan 1, 2025
                    "amount": "-50.75",
                    "description": "Online Purchase"
                }
            ],
            "org": {
                "domain": "mybank.com",
                "sfin-url": "https://sfin.mybank.com"
            },
            "extra": {
                "account-open-date": 978360153
            }
        },
        {
            "id": "2930003",
            "name": "Checking",
            "currency": "USD",
            "balance": "2500.75",
            "available-balance": "2500.75",
            "balance-date": 978366153,
            "transactions": [
                {
                    "id": "12394832938406",
                    "posted": 1641081600, // Jan 2, 2022
                    "amount": "-100.00",
                    "description": "Grocery Store"
                },
                {
                    "id": "12394832938409",
                    "posted": 1641168000, // Jan 3, 2022
                    "amount": "-45.50",
                    "description": "Gas Station"
                },
                {
                    "id": "12394832938410",
                    "posted": 1672617600, // Jan 2, 2023
                    "amount": "2000.00",
                    "description": "Direct Deposit - Payroll"
                },
                {
                    "id": "12394832938411",
                    "posted": 1704153600, // Jan 2, 2024
                    "amount": "-200.00",
                    "description": "Monthly Utilities"
                }
            ],
            "org": {
                "domain": "mybank.com",
                "sfin-url": "https://sfin.mybank.com"
            },
            "extra": {
                "account-open-date": 978360153
            }
        },
        {
            "id": "2930004",
            "name": "Credit Card",
            "currency": "USD",
            "balance": "-1250.30",
            "available-balance": "2249.70",
            "balance-date": 978366153,
            "transactions": [
                {
                    "id": "12394832938412",
                    "posted": 1640995200, // Jan 1, 2022
                    "amount": "-89.99",
                    "description": "Amazon Purchase"
                },
                {
                    "id": "12394832938413",
                    "posted": 1672531200, // Jan 1, 2023
                    "amount": "-150.00",
                    "description": "Restaurant"
                },
                {
                    "id": "12394832938414",
                    "posted": 1704067200, // Jan 1, 2024
                    "amount": "500.00",
                    "description": "Payment - Thank You"
                }
            ],
            "org": {
                "domain": "mybank.com",
                "sfin-url": "https://sfin.mybank.com"
            },
            "extra": {
                "account-open-date": 978360153
            }
        }
    ]
};