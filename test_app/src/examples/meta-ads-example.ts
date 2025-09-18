/**
 * Example demonstrating how to use Meta Ads tools with Mastra
 * 
 * This example shows:
 * 1. Using the pre-configured metaAdsAgent 
 * 2. Manual tool usage for direct API calls
 * 3. Credential management workflow
 */
import { openai } from '@ai-sdk/openai';
import { Agent } from '@mastra/core/agent';
import { mastra } from '../mastra';
import { 
  getAdAccounts, 
  getAccountInfo, 
  setMetaCredentials, 
  clearMetaCredentials,
  storeCredentials 
} from '../mastra/tools/accounts';

// Example 1: Using the pre-configured agent
async function agentExample() {
  try {
    const agent = mastra.getAgent('metaAdsAgent');
    
    console.log("=== Meta Ads Agent Example ===");
    
    // The agent will guide the user through the credential and account workflow
    const response = await agent.generate(`
      Hi! I need help with my Meta Ads accounts. My access token is "test_token_123" 
      and my session ID should be "user-demo-session". Can you help me see all my 
      ad accounts and get details about a specific one?
    `);
    
    console.log("Agent Response:");
    console.log(response.text);

  } catch (error) {
    console.error("Error in agent example:", error);
  }
}

// Example 2: Manual tool usage (direct API calls)
async function directToolExample() {
  try {
    console.log("\n=== Direct Tool Usage Example ===");
    
    const sessionId = "direct-session-123";
    const accessToken = "your-meta-access-token-here";
    
    // Step 1: Store credentials
    console.log("1. Storing credentials...");
    const credentialResult = await setMetaCredentials.execute({
      context: {
        session_id: sessionId,
        access_token: accessToken,
        expires_in: 3600, // 1 hour
        user_id: "me"
      }
    });
    
    console.log("Credential storage result:", credentialResult);
    
    if (!credentialResult.success) {
      console.error("Failed to store credentials");
      return;
    }

    // Step 2: Get ad accounts
    console.log("\n2. Getting ad accounts...");
    const accountsResult = await getAdAccounts.execute({
      context: {
        session_id: sessionId,
        user_id: "me",
        limit: 10
      }
    });
    
    console.log("Accounts result:", JSON.stringify(accountsResult, null, 2));

    // Step 3: Get specific account info
    if (accountsResult.success && accountsResult.data && accountsResult.data.length > 0) {
      console.log("\n3. Getting specific account info...");
      const accountId = accountsResult.data[0].id;
      
      const accountInfoResult = await getAccountInfo.execute({
        context: {
          session_id: sessionId,
          account_id: accountId
        }
      });
      
      console.log("Account info result:", JSON.stringify(accountInfoResult, null, 2));
    }

    // Step 4: Clear credentials (cleanup)
    console.log("\n4. Clearing credentials...");
    const clearResult = await clearMetaCredentials.execute({
      context: {
        session_id: sessionId
      }
    });
    
    console.log("Clear credentials result:", clearResult);

  } catch (error) {
    console.error("Error in direct tool example:", error);
  }
}

// Example 3: Streaming conversation with credential management
async function streamingExample() {
  try {
    const agent = mastra.getAgent('metaAdsAgent');
    
    console.log("\n=== Streaming Example ===");
    
    const response = await agent.stream(`
      I want to check my Meta Ads accounts. My access token is "demo_token_456" 
      and let's use session ID "stream-session-789". Please:
      1. Store my credentials
      2. Show me my ad accounts 
      3. Give me details about the first account
      4. Tell me about DSA compliance if applicable
    `);

    // Process streaming response
    for await (const part of response.fullStream) {
      switch (part.type) {
        case 'text-delta':
          process.stdout.write(part.textDelta);
          break;
        case 'tool-call':
          console.log(`\n[🔧 Tool Call: ${part.toolName}]`);
          console.log(`Arguments: ${JSON.stringify(part.args, null, 2)}`);
          break;
        case 'tool-result':
          console.log(`[✅ Tool Result]`);
          break;
        case 'error':
          console.error(`[❌ Error]: ${part.error}`);
          break;
      }
    }
    
    console.log("\n\nStreaming completed.");

  } catch (error) {
    console.error("Error in streaming example:", error);
  }
}

// Example 4: Programmatic credential management
async function credentialManagementExample() {
  console.log("\n=== Credential Management Example ===");
  
  const sessionId = "cred-demo-session";
  
  // Store credentials programmatically
  storeCredentials(sessionId, {
    access_token: "programmatic_token_789",
    expires_at: Date.now() + (2 * 60 * 60 * 1000), // 2 hours
    user_id: "me"
  });
  
  console.log("✅ Credentials stored programmatically");
  
  // Now use tools that will automatically use stored credentials
  const agent = new Agent({
    name: 'Test Agent',
    model: openai('gpt-4o-mini'),
    tools: { getAdAccounts, getAccountInfo }
  });
  
  const response = await agent.generate(`
    Get my ad accounts for session "${sessionId}" and show me basic info about each one.
  `);
  
  console.log("Agent response:", response.text);
}

// Uncomment to run examples
// agentExample();
// directToolExample();  
// streamingExample();
// credentialManagementExample();

export { 
  agentExample,
  directToolExample, 
  streamingExample,
  credentialManagementExample
};
