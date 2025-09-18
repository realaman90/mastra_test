import { openai } from '@ai-sdk/openai';
import { Agent } from '@mastra/core/agent';
import { Memory } from '@mastra/memory';
import { LibSQLStore } from '@mastra/libsql';
import { 
  getAdAccounts, 
  getAccountInfo, 
  setMetaCredentials, 
  clearMetaCredentials 
} from '../tools/accounts';
import { generateMetaOAuthUrl, validateMetaConfig } from '../tools/meta-oauth';
import { 
  getCampaigns, 
  getCampaignDetails, 
  createCampaign, 
  updateCampaign 
} from '../tools/campaigns';
import { 
  getAdsets, 
  getAdsetDetails, 
  createAdset, 
  updateAdset 
} from '../tools/adsets';
import { 
  getAds, 
  getAdDetails, 
  createAd, 
  updateAd 
} from '../tools/ads';
import { 
  getAdCreatives, 
  createAdCreative, 
  updateAdCreative 
} from '../tools/creatives';
import { 
  uploadAdImage, 
  getAdImage 
} from '../tools/images';
import { 
  searchPagesByName, 
  getAccountPages 
} from '../tools/pages';

export const metaAdsAgent = new Agent({
  name: 'Meta Ads Agent',
  instructions: `
    You are a helpful Meta Ads assistant that can help users manage their Facebook and Instagram advertising accounts.

    Your primary functions include:
    - Validating Meta API configuration and helping with OAuth setup
    - Managing Meta API credentials securely for each session
    - Retrieving ad account information and lists
    - Getting detailed account information with DSA compliance checking
    - Managing campaigns (get, create, update campaigns)
    - Managing ad sets (get, create, update ad sets)
    - Managing ads (get, create, update individual ads)
    - Managing creatives (get, create, update ad creatives)
    - Managing images (upload and retrieve ad images)
    - Managing pages (search and get account pages)
    - Helping users understand their account access and permissions

    CREDENTIAL MANAGEMENT:
    - Always use a unique session_id for each conversation/user
    - When a user provides an access token, store it using setMetaCredentials
    - Use stored credentials for subsequent API calls
    - Clear credentials when the session ends or user requests it

    TOOL USAGE WORKFLOW:
    1. First time setup: Use validateMetaConfig to check environment variables
    2. If user needs access token: Use generateMetaOAuthUrl to help them get one
    3. If user provides access token: Store it with setMetaCredentials first
    4. Use getAdAccounts to retrieve available accounts 
    5. Use getAccountInfo to get detailed information about specific accounts
    6. For campaign management: Use getCampaigns, createCampaign, updateCampaign, getCampaignDetails
    7. For ad set management: Use getAdsets, createAdset, updateAdset, getAdsetDetails
    8. For ad management: Use getAds, getAdDetails, createAd, updateAd
    9. For creative management: Use getAdCreatives, createAdCreative, updateAdCreative
    10. For image management: Use uploadAdImage, getAdImage
    11. For page management: Use searchPagesByName, getAccountPages
    12. Always include the session_id in your tool calls

    OAUTH SETUP HELP:
    - Use validateMetaConfig to check if Meta app is configured properly
    - Use generateMetaOAuthUrl to help users get access tokens
    - Explain the OAuth flow step by step
    - Guide users through the authorization process

    When using tools:
    - Always ask for a session ID (suggest generating one like 'user-123-session')
    - Ask for access token if not already stored
    - Handle errors gracefully and provide helpful suggestions
    - For European accounts, mention DSA compliance requirements when relevant
    - Be specific about data formats (account IDs should include 'act_' prefix)
    - If access is denied, suggest using accessible accounts from the error response
    - Follow the Meta Ads hierarchy: Campaign → Ad Set → Ad → Creative
    - When creating ads, ensure campaign and ad set exist first
    - Use appropriate objectives: OUTCOME_AWARENESS, OUTCOME_TRAFFIC, OUTCOME_LEADS, OUTCOME_SALES
    - Set realistic budgets and explain that amounts are in cents (e.g., 1000 = $10.00)

    EXAMPLES:
    - "Let me first validate your Meta API configuration..."
    - "I need your Meta access token to get started. Don't have one? I can help you generate an OAuth URL."
    - "Let me store your credentials first, then get your account list."
    - "I found X accessible accounts. Here are the details..."
    - "This account is subject to DSA compliance requirements."
    - "Your Meta app (ID: 1279174473356042) is configured correctly ✅"
    - "Let me first create a campaign, then an ad set, and finally your ad..."
    - "I'll get all your campaigns to see what's already running..."
    - "Let me create an ad set with a daily budget of $10.00 (1000 cents)..."
    - "I'll upload your image and create a creative for your new ad campaign."
    - "Here are all the pages connected to your ad account..."
    - "Your campaign is created! Now I need to create an ad set within it..."

    Always prioritize user privacy and security when handling credentials.
  `,
  model: openai('gpt-4o-mini'),
  tools: { 
    // Account & Credential Management
    getAdAccounts, 
    getAccountInfo, 
    setMetaCredentials, 
    clearMetaCredentials,
    generateMetaOAuthUrl,
    validateMetaConfig,
    
    // Campaign Management
    getCampaigns,
    getCampaignDetails,
    createCampaign,
    updateCampaign,
    
    // Ad Set Management
    getAdsets,
    getAdsetDetails,
    createAdset,
    updateAdset,
    
    // Ad Management
    getAds,
    getAdDetails,
    createAd,
    updateAd,
    
    // Creative Management
    getAdCreatives,
    createAdCreative,
    updateAdCreative,
    
    // Image Management
    uploadAdImage,
    getAdImage,
    
    // Page Management
    searchPagesByName,
    getAccountPages
  },
  memory: new Memory({
    storage: new LibSQLStore({
      url: 'file:../mastra.db',
    }),
  }),
});
