#!/usr/bin/env node

/**
 * Test script to verify environment variable setup
 * Run with: npx tsx src/test-env-setup.ts
 */

import { validateMetaConfig, generateMetaOAuthUrl } from './mastra/tools/meta-oauth';
import { mastra } from './mastra';

async function testEnvironmentSetup() {
  console.log('🔧 Testing Meta API Environment Setup\n');

  // Test 1: Validate configuration
  console.log('1. Validating Meta API configuration...');
  const configResult = await validateMetaConfig.execute({
    context: {}
  });

  console.log('Configuration Status:', configResult);
  console.log('');

  if (!configResult.valid) {
    console.log('❌ Configuration incomplete. Please check your .env file.');
    console.log('Missing variables:', configResult.missing_vars.join(', '));
    return;
  }

  // Test 2: Generate OAuth URL
  console.log('2. Testing OAuth URL generation...');
  const oauthResult = await generateMetaOAuthUrl.execute({
    context: {
      redirect_uri: 'https://localhost:3000/callback',
      scopes: 'ads_management,ads_read,business_management',
      state: 'test-state-123'
    }
  });

  console.log('OAuth URL Generation Result:');
  console.log('Success:', oauthResult.success);
  console.log('App ID:', oauthResult.app_id);
  
  if (oauthResult.success) {
    console.log('\n📋 OAuth URL (use this to get access token):');
    console.log(oauthResult.oauth_url);
    console.log('\n📖 Instructions:');
    console.log(oauthResult.instructions);
  }

  // Test 3: Test agent with environment validation
  console.log('\n3. Testing agent with environment validation...');
  const agent = mastra.getAgent('metaAdsAgent');
  
  const response = await agent.generate(`
    Hi! Please validate my Meta API configuration and help me understand 
    what I need to do to get access tokens for my Meta Ads accounts.
  `);
  
  console.log('\nAgent Response:');
  console.log(response.text);
  
  console.log('\n✅ Environment setup test completed!');
}

async function showEnvironmentInfo() {
  console.log('📊 Current Environment Variables:\n');
  
  const envVars = [
    'META_APP_ID',
    'META_APP_SECRET', 
    'META_API_VERSION',
    'META_GRAPH_VERSION',
    'META_ACCESS_TOKEN'
  ];

  envVars.forEach(envVar => {
    const value = process.env[envVar];
    if (value) {
      // Mask sensitive values
      const displayValue = envVar.includes('SECRET') || envVar.includes('TOKEN') 
        ? value.substring(0, 8) + '...' 
        : value;
      console.log(`✅ ${envVar}: ${displayValue}`);
    } else {
      console.log(`❌ ${envVar}: NOT SET`);
    }
  });

  console.log('\n📝 Meta App Information:');
  console.log(`App ID: ${process.env.META_APP_ID || 'NOT_SET'}`);
  console.log(`API Version: ${process.env.META_API_VERSION || 'NOT_SET'}`);
  console.log(`Has App Secret: ${process.env.META_APP_SECRET ? 'YES' : 'NO'}`);
  
  console.log('\n🔗 Useful Meta Developer Links:');
  console.log('• Meta for Developers: https://developers.facebook.com/');
  console.log(`• Your App Dashboard: https://developers.facebook.com/apps/${process.env.META_APP_ID || 'YOUR_APP_ID'}/`);
  console.log('• Graph API Explorer: https://developers.facebook.com/tools/explorer/');
  console.log('• Access Token Debugger: https://developers.facebook.com/tools/debug/accesstoken/');
}

// Run tests if this file is executed directly
if (require.main === module) {
  showEnvironmentInfo()
    .then(() => console.log('\n' + '='.repeat(60) + '\n'))
    .then(() => testEnvironmentSetup())
    .catch(console.error);
}

export { testEnvironmentSetup, showEnvironmentInfo };
