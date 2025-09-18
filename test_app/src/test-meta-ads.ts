#!/usr/bin/env node

/**
 * Test script to demonstrate Meta Ads tools functionality
 * Run with: npx tsx src/test-meta-ads.ts
 */

import { mastra } from './mastra';
import { 
  setMetaCredentials, 
  getAdAccounts, 
  getAccountInfo,
  storeCredentials 
} from './mastra/tools/accounts';

async function testAgent() {
  console.log('=== Testing Meta Ads Agent ===\n');
  
  try {
    const agent = mastra.getAgent('metaAdsAgent');
    
    // Test agent with credential management
    const response = await agent.generate(`
      Hi! I want to test my Meta Ads integration. 
      Let's use session ID "test-session-123" and access token "test-token-456".
      Please:
      1. Store my credentials
      2. Try to get my ad accounts
      3. Show me what happens with these test credentials
    `);
    
    console.log('Agent Response:');
    console.log(response.text);
    console.log('\n' + '='.repeat(50) + '\n');
    
  } catch (error) {
    console.error('Agent test error:', error);
  }
}

async function testDirectTools() {
  console.log('=== Testing Direct Tools ===\n');
  
  const sessionId = 'direct-test-session';
  const testToken = 'test-access-token-123';
  
  try {
    // Step 1: Test credential storage
    console.log('1. Testing credential storage...');
    const credResult = await setMetaCredentials.execute({
      context: {
        session_id: sessionId,
        access_token: testToken,
        expires_in: 3600,
        user_id: 'me'
      }
    });
    
    console.log('✅ Credential storage result:', JSON.stringify(credResult, null, 2));
    
    // Step 2: Test getting accounts (will show error since we're using test credentials)
    console.log('\n2. Testing getAdAccounts...');
    const accountsResult = await getAdAccounts.execute({
      context: {
        session_id: sessionId,
        user_id: 'me',
        limit: 5
      }
    });
    
    console.log('📊 Accounts result:', JSON.stringify(accountsResult, null, 2));
    
    // Step 3: Test getting account info
    console.log('\n3. Testing getAccountInfo...');
    const accountInfoResult = await getAccountInfo.execute({
      context: {
        session_id: sessionId,
        account_id: 'act_123456789'
      }
    });
    
    console.log('🏢 Account info result:', JSON.stringify(accountInfoResult, null, 2));
    
  } catch (error) {
    console.error('❌ Direct tools test error:', error);
  }
}

async function testCredentialManagement() {
  console.log('=== Testing Credential Management ===\n');
  
  const sessionId = 'cred-mgmt-test';
  
  // Test programmatic credential storage
  console.log('1. Storing credentials programmatically...');
  storeCredentials(sessionId, {
    access_token: 'programmatic-token-789',
    expires_at: Date.now() + (30 * 60 * 1000), // 30 minutes
    user_id: 'me'
  });
  console.log('✅ Credentials stored');
  
  // Test credential retrieval
  console.log('\n2. Retrieving stored credentials...');
  const { getCredentials } = require('./mastra/tools/accounts');
  const retrievedCreds = getCredentials(sessionId);
  
  if (retrievedCreds) {
    console.log('✅ Retrieved credentials:', {
      access_token: retrievedCreds.access_token.substring(0, 20) + '...',
      expires_at: new Date(retrievedCreds.expires_at!).toISOString(),
      user_id: retrievedCreds.user_id
    });
  } else {
    console.log('❌ No credentials found');
  }
  
  // Test expiration
  console.log('\n3. Testing credential expiration...');
  const shortLivedSessionId = 'short-lived-test';
  storeCredentials(shortLivedSessionId, {
    access_token: 'expires-soon',
    expires_at: Date.now() + 1000, // 1 second
    user_id: 'me'
  });
  
  console.log('✅ Stored short-lived credentials (1 second expiration)');
  
  // Wait and check if expired
  setTimeout(() => {
    const expiredCreds = getCredentials(shortLivedSessionId);
    if (expiredCreds) {
      console.log('❌ Credentials should have expired but are still there');
    } else {
      console.log('✅ Credentials properly expired and were removed');
    }
  }, 1500);
}

async function runTests() {
  console.log('🚀 Starting Meta Ads Tools Tests\n');
  
  await testAgent();
  await testDirectTools();
  await testCredentialManagement();
  
  console.log('\n🎉 Tests completed!');
  console.log('\nTo test with real Meta credentials:');
  console.log('1. Get a Meta API access token from Meta for Developers');
  console.log('2. Replace "test-token-456" with your real token');
  console.log('3. Make sure the meta-ads-remote MCP server is available');
  console.log('4. Run the tests again');
}

// Run tests if this file is executed directly
if (require.main === module) {
  runTests().catch(console.error);
}

export { testAgent, testDirectTools, testCredentialManagement };
