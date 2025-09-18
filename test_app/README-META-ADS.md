# Meta Ads Tools with Mastra

This implementation provides Meta Ads functionality through direct Meta Graph API calls with temporary credential storage, equivalent to your Python functions.

## What's Implemented

The implementation creates Mastra tools that call Meta Graph API directly with session-based credential management:

### Available Tools
- `getAdAccounts` - Get ad accounts accessible by a user (equivalent to your `get_ad_accounts()`)
- `getAccountInfo` - Get detailed information about a specific ad account (equivalent to your `get_account_info()`)
- `setMetaCredentials` - Store Meta API credentials temporarily for a session
- `clearMetaCredentials` - Clear stored credentials for a session

### Key Features (Same as your Python code)
- ✅ Error handling for inaccessible accounts
- ✅ DSA compliance detection for European accounts  
- ✅ Helpful error messages with accessible account suggestions
- ✅ Automatic account ID format handling (`act_` prefix)
- ✅ Temporary credential storage with automatic expiration
- ✅ Session-based access control

## Python Function Equivalents

| Your Python Function | Mastra Tool | Key Features |
|----------------------|-------------|---------------|
| `get_ad_accounts(access_token, user_id, limit)` | `getAdAccounts` | ✅ Same parameters<br/>✅ Session-based credentials<br/>✅ Error handling |
| `get_account_info(account_id, access_token)` | `getAccountInfo` | ✅ DSA compliance detection<br/>✅ Accessible accounts on error<br/>✅ European account detection |

## Quick Start

### 1. Use the Pre-configured Agent

```typescript
import { mastra } from './mastra';

const agent = mastra.getAgent('metaAdsAgent');

// The agent handles credential storage and account retrieval automatically
const response = await agent.generate(`
  Hi! My access token is "YOUR_ACCESS_TOKEN" and my session ID is "user-123". 
  Please show me all my ad accounts and get details about the first one.
`);

console.log(response.text);
```

### 2. Manual Tool Usage

```typescript
import { 
  setMetaCredentials, 
  getAdAccounts, 
  getAccountInfo 
} from './mastra/tools/accounts';

// Step 1: Store credentials
await setMetaCredentials.execute({
  context: {
    session_id: "user-session-123",
    access_token: "YOUR_ACCESS_TOKEN",
    expires_in: 3600 // 1 hour
  }
});

// Step 2: Get accounts (uses stored credentials automatically)
const accountsResult = await getAdAccounts.execute({
  context: {
    session_id: "user-session-123",
    user_id: "me",
    limit: 10
  }
});

// Step 3: Get specific account info
const accountInfo = await getAccountInfo.execute({
  context: {
    session_id: "user-session-123", 
    account_id: "act_123456789"
  }
});
```

### 3. Programmatic Credential Storage

```typescript
import { storeCredentials, getCredentials } from './mastra/tools/accounts';

// Store credentials directly
storeCredentials("session-id", {
  access_token: "your-token",
  expires_at: Date.now() + (60 * 60 * 1000), // 1 hour
  user_id: "me"
});

// Retrieve credentials
const creds = getCredentials("session-id");
console.log(creds?.access_token);
```

## How It Works

### Credential Management
1. **Store**: Credentials are stored in memory with automatic expiration
2. **Session-based**: Each user/conversation has a unique session ID
3. **Auto-cleanup**: Expired credentials are automatically removed
4. **Secure**: Credentials are only stored temporarily (default 1 hour)

### Tool Workflow
1. User provides access token → Store with `setMetaCredentials`
2. Tools check for stored credentials using session_id
3. If credentials exist and valid → Use for API calls
4. If no credentials → Return error asking for credentials
5. On error → Provide helpful suggestions (like accessible accounts)

### Error Handling (Same as your Python code)
- **Invalid credentials**: Clear error message
- **Account not accessible**: Shows list of accessible accounts
- **DSA compliance**: Automatic detection for European accounts
- **Missing parameters**: Helpful validation messages

## Agent Instructions

The `metaAdsAgent` is pre-configured with smart instructions that:
- Guide users through credential storage
- Handle session management automatically
- Provide helpful error messages
- Explain DSA compliance when relevant
- Suggest account IDs when access is denied

## Files Created/Modified

- ✅ `src/mastra/tools/accounts.ts` - Direct tools + credential management
- ✅ `src/mastra/agents/meta-ads-agent.ts` - Smart agent with workflow instructions
- ✅ `src/examples/meta-ads-example.ts` - Complete usage examples
- ✅ `src/mastra/index.ts` - Updated to include the new agent

## Example Session Flow

```typescript
// 1. User starts conversation
const response1 = await agent.generate(`
  I want to check my Meta ads. My token is "abc123" and session is "user-456".
`);
// Agent stores credentials and shows accounts

// 2. User asks for specific account
const response2 = await agent.generate(`
  Show me details for account act_789012345
`);
// Agent uses stored credentials, provides account details + DSA info

// 3. Credentials expire automatically after 1 hour
// 4. User can clear credentials manually if needed
```

## Differences from Python Code

| Aspect | Python Code | Mastra Implementation |
|--------|-------------|----------------------|
| **Credentials** | Per-function parameter | Session-based storage |
| **State** | Stateless functions | Session-aware tools |
| **Usage** | Direct API calls | Agent-guided workflow |
| **Error Handling** | Return JSON errors | Rich error objects + suggestions |
| **Integration** | Standalone functions | Integrated with Mastra ecosystem |

## Benefits Over Python Approach

1. **Session Management**: Credentials stored securely per session
2. **Agent Integration**: Natural language interface for account management  
3. **Error Recovery**: Smart suggestions when things go wrong
4. **Type Safety**: Full TypeScript support with Zod schemas
5. **Memory Management**: Automatic credential cleanup
6. **Extensibility**: Easy to add more Meta Ads functionality

Your Python functions work perfectly! This Mastra implementation provides the same core functionality with added session management, agent integration, and a better developer experience.
