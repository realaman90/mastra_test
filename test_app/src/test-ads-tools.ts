#!/usr/bin/env node

/**
 * Test script for Meta Ads tools functionality
 * Run with: npx tsx src/test-ads-tools.ts
 */

import { mastra } from './mastra';
import { 
  setMetaCredentials,
  getAds,
  getAdDetails,
  createAd,
  getAdCreatives,
  uploadAdImage,
  getAccountPages
} from './mastra/tools';

async function testAdsAgent() {
  console.log('🎯 Testing Meta Ads Agent with Full Functionality\n');
  
  try {
    const agent = mastra.getAgent('metaAdsAgent');
    
    // Test comprehensive ad management workflow
    const response = await agent.generate(`
      Hi! I want to test the full Meta Ads functionality. My access token is "test-token-789" 
      and let's use session ID "ads-test-session".
      
      Please help me with:
      1. Store my credentials
      2. Show me my ad accounts
      3. Get all ads from my first account
      4. Show me the pages connected to my account
      5. Explain how I can upload images and create new ads
      
      Walk me through each step and show what's available.
    `);
    
    console.log('🤖 Agent Response:');
    console.log(response.text);
    console.log('\n' + '='.repeat(60) + '\n');
    
  } catch (error) {
    console.error('❌ Agent test error:', error);
  }
}

async function testDirectAdsTools() {
  console.log('🛠️ Testing Direct Ads Tools\n');
  
  const sessionId = 'direct-ads-test-session';
  const testToken = 'test-ads-token-123';
  
  try {
    // Step 1: Test credential storage
    console.log('1. Testing ads credential storage...');
    const credResult = await setMetaCredentials.execute({
      context: {
        session_id: sessionId,
        access_token: testToken,
        expires_in: 3600,
        user_id: 'me'
      }
    });
    
    console.log('✅ Credential storage result:', JSON.stringify(credResult, null, 2));
    
    // Step 2: Test getting ads (will show error since we're using test credentials)
    console.log('\n2. Testing getAds...');
    const adsResult = await getAds.execute({
      context: {
        session_id: sessionId,
        account_id: 'act_123456789',
        limit: 5
      }
    });
    
    console.log('📱 Ads result:', JSON.stringify(adsResult, null, 2));

    // Step 3: Test getting ad details
    console.log('\n3. Testing getAdDetails...');
    const adDetailsResult = await getAdDetails.execute({
      context: {
        session_id: sessionId,
        ad_id: '23842614006130185'
      }
    });
    
    console.log('🔍 Ad details result:', JSON.stringify(adDetailsResult, null, 2));

    // Step 4: Test getting ad creatives
    console.log('\n4. Testing getAdCreatives...');
    const creativesResult = await getAdCreatives.execute({
      context: {
        session_id: sessionId,
        ad_id: '23842614006130185'
      }
    });
    
    console.log('🎨 Creatives result:', JSON.stringify(creativesResult, null, 2));

    // Step 5: Test upload ad image (will show helpful error)
    console.log('\n5. Testing uploadAdImage...');
    const imageResult = await uploadAdImage.execute({
      context: {
        session_id: sessionId,
        account_id: 'act_123456789',
        image_url: 'https://example.com/test-image.jpg'
      }
    });
    
    console.log('🖼️ Image upload result:', JSON.stringify(imageResult, null, 2));

    // Step 6: Test getting account pages
    console.log('\n6. Testing getAccountPages...');
    const pagesResult = await getAccountPages.execute({
      context: {
        session_id: sessionId,
        account_id: 'act_123456789'
      }
    });
    
    console.log('📄 Pages result:', JSON.stringify(pagesResult, null, 2));

  } catch (error) {
    console.error('❌ Direct ads tools test error:', error);
  }
}

async function testStreamingAdsWorkflow() {
  console.log('🎥 Testing Streaming Ads Workflow\n');
  
  try {
    const agent = mastra.getAgent('metaAdsAgent');
    
    const response = await agent.stream(`
      I want to create a complete ad campaign. My access token is "stream-test-token" 
      and session ID is "streaming-ads-session".
      
      Help me with this workflow:
      1. Set up my credentials
      2. Show me my ad accounts
      3. Get existing ads to understand the current setup
      4. Explain the process for uploading images and creating creatives
      5. Guide me through creating a new ad
      
      Please be detailed and show me what each step involves.
    `);

    console.log('🎬 Streaming Response:');
    
    // Process streaming response
    for await (const part of response.fullStream) {
      switch (part.type) {
        case 'text-delta':
          process.stdout.write(part.textDelta);
          break;
        case 'tool-call':
          console.log(`\n[🔧 Tool: ${part.toolName}]`);
          console.log(`📥 Args: ${JSON.stringify(part.args, null, 2)}`);
          break;
        case 'tool-result':
          console.log(`[✅ Tool completed]`);
          break;
        case 'error':
          console.error(`[❌ Error]: ${part.error}`);
          break;
      }
    }
    
    console.log('\n\n🎉 Streaming workflow completed!');

  } catch (error) {
    console.error('❌ Streaming test error:', error);
  }
}

async function showToolsOverview() {
  console.log('📊 Meta Ads Tools Overview\n');
  
  console.log('🏢 Account & Credential Management:');
  console.log('  • getAdAccounts - Get user\'s ad accounts');
  console.log('  • getAccountInfo - Get detailed account info with DSA compliance');
  console.log('  • setMetaCredentials - Store access tokens securely');
  console.log('  • validateMetaConfig - Check environment setup');
  console.log('  • generateMetaOAuthUrl - Help get access tokens');
  
  console.log('\n📱 Ad Management:');
  console.log('  • getAds - Get ads with optional campaign/adset filtering');
  console.log('  • getAdDetails - Get detailed information about specific ads');
  console.log('  • createAd - Create new ads with existing creatives');
  console.log('  • updateAd - Update ad settings (status, bid, tracking)');
  
  console.log('\n🎨 Creative Management:');
  console.log('  • getAdCreatives - Get creative details for ads');
  console.log('  • createAdCreative - Create new creatives with images');
  console.log('  • updateAdCreative - Update creative content and settings');
  
  console.log('\n🖼️ Image Management:');
  console.log('  • uploadAdImage - Upload images from URLs or base64');
  console.log('  • getAdImage - Get and analyze ad images');
  
  console.log('\n📄 Page Management:');
  console.log('  • getAccountPages - Get pages connected to ad accounts');
  console.log('  • searchPagesByName - Search for specific pages by name');
  
  console.log('\n🔗 All tools support:');
  console.log('  • Session-based credential storage');
  console.log('  • Comprehensive error handling');
  console.log('  • Direct Meta Graph API calls');
  console.log('  • Same functionality as your Python code');
  
  console.log('\n📚 Environment Variables Used:');
  console.log(`  • META_APP_ID: ${process.env.META_APP_ID || 'NOT_SET'}`);
  console.log(`  • META_API_VERSION: ${process.env.META_API_VERSION || 'NOT_SET'}`);
  console.log(`  • META_APP_SECRET: ${process.env.META_APP_SECRET ? 'SET' : 'NOT_SET'}`);
}

// Run tests
async function runAllAdsTests() {
  await showToolsOverview();
  
  console.log('\n' + '='.repeat(80) + '\n');
  
  await testAdsAgent();
  
  console.log('='.repeat(80) + '\n');
  
  await testDirectAdsTools();
  
  console.log('='.repeat(80) + '\n');
  
  await testStreamingAdsWorkflow();
  
  console.log('\n✨ All Meta Ads tools tests completed!');
  console.log('\n💡 To test with real data:');
  console.log('1. Get a real Meta API access token');
  console.log('2. Replace the test tokens with your real token');
  console.log('3. Use real account IDs and ad IDs');
  console.log('4. Run the tests again to see actual Meta Ads data');
}

// Run tests if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runAllAdsTests().catch(console.error);
}

export { 
  testAdsAgent, 
  testDirectAdsTools, 
  testStreamingAdsWorkflow, 
  showToolsOverview 
};
