#!/usr/bin/env node

/**
 * Test script for direct Meta Graph API calls
 * Run with: npx tsx src/test-direct-api.ts
 */

import { 
  setMetaCredentials, 
  getAdAccounts, 
  getAccountInfo,
  storeCredentials 
} from './mastra/tools/accounts';
import { validateMetaConfig, generateMetaOAuthUrl } from './mastra/tools/meta-oauth';

async function testDirectAPI() {
  console.log('🚀 Testing Direct Meta Graph API Integration\n');

  // Step 1: Validate environment configuration
  console.log('1. Validating Meta API configuration...');
  const configResult = await validateMetaConfig.execute({ context: {} });
  
  console.log('Configuration result:', JSON.stringify(configResult, null, 2));
  
  if (!configResult.valid) {
    console.log('\n❌ Environment not properly configured. Please check your .env file.');
    return;
  }
  
  console.log('✅ Meta API configuration is valid!\n');

  // Step 2: Generate OAuth URL for getting access token
  console.log('2. Generating OAuth URL...');
  const oauthResult = await generateMetaOAuthUrl.execute({
    context: {
      redirect_uri: 'https://localhost:3000/auth/callback',
      scopes: 'ads_management,ads_read,business_management',
      state: 'test-state-456'
    }
  });
  
  if (oauthResult.success) {
    console.log('📋 OAuth URL (visit this to get an access token):');
    console.log(oauthResult.oauth_url);
    console.log('\n📖 Instructions:');
    console.log(oauthResult.instructions);
  }

  // Step 3: Test with demo credentials (will fail but shows the flow)
  console.log('\n3. Testing with demo credentials...');
  const sessionId = 'direct-api-test-session';
  const demoToken = 'DEMO_ACCESS_TOKEN_REPLACE_WITH_REAL_TOKEN';

  // Store demo credentials
  const credResult = await setMetaCredentials.execute({
    context: {
      session_id: sessionId,
      access_token: demoToken,
      expires_in: 3600,
      user_id: 'me'
    }
  });
  
  console.log('Credential storage result:', credResult);

  // Test getting accounts (will show proper error handling)
  console.log('\n4. Testing getAdAccounts with demo token...');
  const accountsResult = await getAdAccounts.execute({
    context: {
      session_id: sessionId,
      user_id: 'me',
      limit: 10
    }
  });
  
  console.log('Ad Accounts result:', JSON.stringify(accountsResult, null, 2));

  // Test getting account info
  console.log('\n5. Testing getAccountInfo with demo token...');
  const accountInfoResult = await getAccountInfo.execute({
    context: {
      session_id: sessionId,
      account_id: 'act_123456789'
    }
  });
  
  console.log('Account Info result:', JSON.stringify(accountInfoResult, null, 2));

  console.log('\n✅ Direct API test completed!');
  console.log('\n🔑 To test with real data:');
  console.log('1. Visit the OAuth URL above to get a real access token');
  console.log('2. Replace DEMO_ACCESS_TOKEN_REPLACE_WITH_REAL_TOKEN with your real token');
  console.log('3. Run this test again');
}

async function testRealToken() {
  const realToken = process.env.META_ACCESS_TOKEN;
  
  if (!realToken) {
    console.log('❌ No META_ACCESS_TOKEN found in environment variables');
    console.log('Set META_ACCESS_TOKEN in your .env file to test with real data');
    return;
  }

  console.log('🔑 Testing with real access token...\n');

  const sessionId = 'real-token-test';
  
  // Store real credentials
  storeCredentials(sessionId, {
    access_token: realToken,
    expires_at: Date.now() + (60 * 60 * 1000), // 1 hour
    user_id: 'me'
  });
  
  console.log('✅ Real credentials stored\n');

  // Test real API calls
  console.log('1. Getting real ad accounts...');
  const accountsResult = await getAdAccounts.execute({
    context: {
      session_id: sessionId,
      user_id: 'me',
      limit: 5
    }
  });
  
  console.log('Real accounts result:', JSON.stringify(accountsResult, null, 2));
  
  if (accountsResult.success && accountsResult.data && accountsResult.data.length > 0) {
    console.log('\n2. Getting details for first account...');
    const firstAccountId = accountsResult.data[0].id;
    
    const accountInfoResult = await getAccountInfo.execute({
      context: {
        session_id: sessionId,
        account_id: firstAccountId
      }
    });
    
    console.log('Real account info result:', JSON.stringify(accountInfoResult, null, 2));
  }
  
  console.log('\n✅ Real token test completed!');
}

// Run tests
async function runAllTests() {
  await testDirectAPI();
  
  console.log('\n' + '='.repeat(60) + '\n');
  
  await testRealToken();
}

if (require.main === module) {
  runAllTests().catch(console.error);
}

export { testDirectAPI, testRealToken };
