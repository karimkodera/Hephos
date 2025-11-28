#!/bin/bash
#cd /puppeteer-actual/server || exit 1  # Ensure we move to the correct directory
node -v
npm install  # Install dependencies if needed
npm run clean
npm run clean-modules
npm install  # Install dependencies if needed
npm run build
npm run prod
#bash
