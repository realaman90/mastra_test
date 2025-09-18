#!/usr/bin/env node

/**
 * Test script for complete Meta Ads workflow: Campaign → Ad Set → Ad → Creative
 * Run with: npx tsx src/test-complete-workflow.ts
 */

import { mastra } from './mastra';
import { 
  setMetaCredentials,
  createCampaign,
  createAdset,
  createAd,
  createAdCreative,
  uploadAdImage,
  getCampaigns,
  getAdsets,
  getAds
} from './mastra/tools';

async function testCompleteWorkflowWithAgent() {
  console.log('🎯 Testing Complete Meta Ads Workflow with Agent\n');
  
  try {
    const agent = mastra.getAgent('metaAdsAgent');
    
    // Test the complete workflow that was failing before
    const response = await agent.generate(`
      Hi! I want to create a complete ad campaign from scratch. My access token is "test-workflow-token" 
      and let's use session ID "complete-workflow-session".
      
      Please help me:
      1. Store my credentials
      2. Show me my ad accounts
      3. Create a new campaign called "Test Campaign" with OUTCOME_TRAFFIC objective
      4. Create an ad set called "Test Ad Set" with $20 daily budget in that campaign
      5. Create an ad called "Test Ad" in that ad set
      
      Walk me through the complete process step by step, explaining the Meta Ads hierarchy.
    `);
    
    console.log('🤖 Agent Response:');
    console.log(response.text);
    console.log('\n' + '='.repeat(60) + '\n');
    
  } catch (error) {
    console.error('❌ Agent workflow test error:', error);
  }
}

async function testDirectWorkflowTools() {
  console.log('🛠️ Testing Direct Workflow Tools\n');
  
  const sessionId = 'direct-workflow-test-session';
  const testToken = 'test-workflow-token-123';
  const testAccountId = 'act_123456789';
  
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
    
    // Step 2: Test creating campaign
    console.log('\n2. Testing createCampaign...');
    const campaignResult = await createCampaign.execute({
      context: {
        session_id: sessionId,
        account_id: testAccountId,
        name: 'Test Direct Campaign',
        objective: 'OUTCOME_TRAFFIC',
        status: 'PAUSED',
        daily_budget: 2000 // $20.00 in cents
      }
    });
    
    console.log('🏢 Campaign creation result:', JSON.stringify(campaignResult, null, 2));

    // Step 3: Test creating ad set (this would normally use the campaign ID from step 2)
    console.log('\n3. Testing createAdset...');
    const adsetResult = await createAdset.execute({
      context: {
        session_id: sessionId,
        account_id: testAccountId,
        campaign_id: 'test_campaign_id_123', // In real usage, this would be from campaignResult.id
        name: 'Test Direct Ad Set',
        optimization_goal: 'LINK_CLICKS',
        billing_event: 'IMPRESSIONS',
        daily_budget: 1500, // $15.00 in cents
        targeting: {
          age_min: 25,
          age_max: 65,
          geo_locations: {
            countries: ['US']
          }
        }
      }
    });
    
    console.log('📊 Ad set creation result:', JSON.stringify(adsetResult, null, 2));

    // Step 4: Test creating ad (this would normally use the ad set ID from step 3)
    console.log('\n4. Testing createAd...');
    const adResult = await createAd.execute({
      context: {
        session_id: sessionId,
        account_id: testAccountId,
        name: 'Test Direct Ad',
        adset_id: 'test_adset_id_456', // In real usage, this would be from adsetResult.id
        creative_id: 'test_creative_id_789' // Would need to create/upload creative first
      }
    });
    
    console.log('📱 Ad creation result:', JSON.stringify(adResult, null, 2));

    // Step 5: Test getting campaigns
    console.log('\n5. Testing getCampaigns...');
    const campaignsListResult = await getCampaigns.execute({
      context: {
        session_id: sessionId,
        account_id: testAccountId,
        limit: 5
      }
    });
    
    console.log('🏢 Campaigns list result:', JSON.stringify(campaignsListResult, null, 2));

    // Step 6: Test getting ad sets
    console.log('\n6. Testing getAdsets...');
    const adsetsListResult = await getAdsets.execute({
      context: {
        session_id: sessionId,
        account_id: testAccountId,
        limit: 5
      }
    });
    
    console.log('📊 Ad sets list result:', JSON.stringify(adsetsListResult, null, 2));

  } catch (error) {
    console.error('❌ Direct workflow tools test error:', error);
  }
}

async function testStreamingWorkflow() {
  console.log('🎥 Testing Streaming Complete Workflow\n');
  
  try {
    const agent = mastra.getAgent('metaAdsAgent');
    
    const response = await agent.stream(`
      I need to create a full advertising campaign. My access token is "stream-workflow-token" 
      and session ID is "streaming-workflow-session".
      
      Please create:
      1. A campaign called "Holiday Sale Campaign" with OUTCOME_SALES objective
      2. An ad set called "Christmas Shoppers" targeting ages 25-55 in the US with $30 daily budget
      3. An ad called "Holiday Special Ad" 
      4. Show me the complete hierarchy when done
      
      Explain each step and what you're doing.
    `);

    console.log('🎬 Streaming Workflow Response:');
    
    let toolCallCount = 0;
    
    // Process streaming response
    for await (const part of response.fullStream) {
      switch (part.type) {
        case 'text-delta':
          process.stdout.write(part.textDelta);
          break;
        case 'tool-call':
          toolCallCount++;
          console.log(`\n[🔧 Tool ${toolCallCount}: ${part.toolName}]`);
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
    
    console.log(`\n\n🎉 Streaming workflow completed! Used ${toolCallCount} tools.`);

  } catch (error) {
    console.error('❌ Streaming workflow test error:', error);
  }
}

async function showWorkflowOverview() {
  console.log('📊 Meta Ads Complete Workflow Overview\n');
  
  console.log('🏗️ Meta Ads Hierarchy:');
  console.log('  1. 🏢 Campaign (highest level, sets objective and overall budget)');
  console.log('  2. 📊 Ad Set (targeting, audience, optimization, budget allocation)');
  console.log('  3. 📱 Ad (connects creative to ad set, actual ad shown to users)');
  console.log('  4. 🎨 Creative (images, text, videos, call-to-action)');
  
  console.log('\n📝 Complete Workflow Steps:');
  console.log('  Step 1: Store credentials with setMetaCredentials');
  console.log('  Step 2: Get accounts with getAdAccounts');
  console.log('  Step 3: Create campaign with createCampaign');
  console.log('  Step 4: Create ad set with createAdset (uses campaign ID)');
  console.log('  Step 5: Upload image with uploadAdImage (optional)');
  console.log('  Step 6: Create creative with createAdCreative (uses image hash)');
  console.log('  Step 7: Create ad with createAd (uses ad set ID and creative ID)');
  
  console.log('\n💰 Budget Guidelines:');
  console.log('  • All budgets are specified in cents (1000 = $10.00)');
  console.log('  • Daily budgets: recommended minimum $5-10 per ad set');
  console.log('  • Campaign budget vs ad set budget (choose one approach)');
  
  console.log('\n🎯 Objectives Available:');
  console.log('  • OUTCOME_AWARENESS - Brand awareness');
  console.log('  • OUTCOME_TRAFFIC - Website visits');
  console.log('  • OUTCOME_ENGAGEMENT - Likes, comments, shares');
  console.log('  • OUTCOME_LEADS - Lead generation');
  console.log('  • OUTCOME_SALES - Conversions and sales');
  console.log('  • OUTCOME_APP_PROMOTION - App installs');
  
  console.log('\n🎨 New Tools Available:');
  console.log('  Campaign Management: getCampaigns, createCampaign, updateCampaign, getCampaignDetails');
  console.log('  Ad Set Management: getAdsets, createAdset, updateAdset, getAdsetDetails');
  console.log('  Ad Management: getAds, createAd, updateAd, getAdDetails');
  console.log('  Creative Management: getAdCreatives, createAdCreative, updateAdCreative');
  
  console.log('\n📚 Environment Variables:');
  console.log(`  • META_APP_ID: ${process.env.META_APP_ID || 'NOT_SET'}`);
  console.log(`  • META_API_VERSION: ${process.env.META_API_VERSION || 'NOT_SET'}`);
  console.log(`  • META_APP_SECRET: ${process.env.META_APP_SECRET ? 'SET' : 'NOT_SET'}`);
}

// Run tests
async function runCompleteWorkflowTests() {
  await showWorkflowOverview();
  
  console.log('\n' + '='.repeat(80) + '\n');
  
  await testCompleteWorkflowWithAgent();
  
  console.log('='.repeat(80) + '\n');
  
  await testDirectWorkflowTools();
  
  console.log('='.repeat(80) + '\n');
  
  await testStreamingWorkflow();
  
  console.log('\n✨ All complete workflow tests completed!');
  console.log('\n💡 The agent should now be able to:');
  console.log('1. ✅ Create campaigns when asked to create ads');
  console.log('2. ✅ Create ad sets when creating ads');
  console.log('3. ✅ Follow the proper Meta Ads hierarchy');
  console.log('4. ✅ Handle the complete workflow without getting stuck');
  console.log('\n🎯 Try asking the agent: "Create an ad for my holiday sale"');
  console.log('   The agent should now know to create campaign → ad set → ad in sequence!');
}

// Run tests if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runCompleteWorkflowTests().catch(console.error);
}

export { 
  testCompleteWorkflowWithAgent, 
  testDirectWorkflowTools, 
  testStreamingWorkflow, 
  showWorkflowOverview 
};
