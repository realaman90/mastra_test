import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

// Load environment variables
if (typeof process !== 'undefined' && process.env) {
  // Environment variables are available
} else {
  console.warn('Environment variables not available in this context');
}

/**
 * Meta API Configuration from environment variables
 */
const META_CONFIG = {
  APP_ID: process.env.META_APP_ID || '',
  APP_SECRET: process.env.META_APP_SECRET || '', 
  API_VERSION: process.env.META_API_VERSION || 'v23.0',
  GRAPH_VERSION: process.env.META_GRAPH_VERSION || 'v23.0',
  DEFAULT_ACCESS_TOKEN: process.env.META_ACCESS_TOKEN || null,
};

/**
 * Temporary credential storage for Meta Ads API
 * In production, you should use a more secure storage mechanism
 */
interface MetaCredentials {
  access_token: string;
  expires_at?: number;
  user_id?: string;
  app_id?: string;
  api_version?: string;
}

const credentialsStore = new Map<string, MetaCredentials>();

/**
 * Store Meta API credentials temporarily
 */
export const storeCredentials = (sessionId: string, credentials: MetaCredentials) => {
  // Set expiration time if not provided (default 1 hour)
  if (!credentials.expires_at) {
    credentials.expires_at = Date.now() + (60 * 60 * 1000);
  }
  
  // Add Meta app configuration to stored credentials
  const enhancedCredentials = {
    ...credentials,
    app_id: credentials.app_id || META_CONFIG.APP_ID,
    api_version: credentials.api_version || META_CONFIG.API_VERSION,
  };
  
  credentialsStore.set(sessionId, enhancedCredentials);
  
  // Clean up expired credentials
  setTimeout(() => {
    credentialsStore.delete(sessionId);
  }, credentials.expires_at - Date.now());
};

/**
 * Get stored credentials for a session
 */
export const getCredentials = (sessionId: string): MetaCredentials | null => {
  const credentials = credentialsStore.get(sessionId);
  
  if (!credentials) {
    return null;
  }
  
  // Check if expired
  if (credentials.expires_at && Date.now() > credentials.expires_at) {
    credentialsStore.delete(sessionId);
    return null;
  }
  
  return credentials;
};

/**
 * Clear stored credentials for a session
 */
export const clearCredentials = (sessionId: string) => {
  credentialsStore.delete(sessionId);
};

/**
 * Get ad accounts accessible by a user using Meta Ads MCP tool
 */
export const getAdAccounts = createTool({
  id: 'get-ad-accounts',
  description: 'Get ad accounts accessible by a user from Meta Ads API',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    user_id: z.string().default('me').describe('Meta user ID or "me" for the current user'),
    limit: z.number().default(200).describe('Maximum number of accounts to return (default: 200)'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
  }),
  outputSchema: z.object({
    data: z.array(z.object({
      id: z.string(),
      name: z.string(),
      account_id: z.string(),
      account_status: z.number(),
      amount_spent: z.string(),
      balance: z.string(),
      currency: z.string(),
      age: z.number(),
      business_city: z.string().optional(),
      business_country_code: z.string().optional(),
    })).optional(),
    error: z.object({
      message: z.string(),
      details: z.string().optional(),
    }).optional(),
    success: z.boolean(),
  }),
  execute: async ({ context }) => {
    try {
      // Get access token from context or stored credentials
      let access_token = context.access_token;
      
      if (!access_token) {
        const storedCredentials = getCredentials(context.session_id);
        if (!storedCredentials) {
          return {
            success: false,
            error: {
              message: 'No access token provided and no valid stored credentials found',
              details: 'Please provide an access_token or store credentials using storeCredentials()',
            },
          };
        }
        access_token = storedCredentials.access_token;
      }

      // Direct call to Meta Graph API
      const apiVersion = META_CONFIG.API_VERSION;
      const endpoint = `https://graph.facebook.com/${apiVersion}/${context.user_id}/adaccounts`;
      
      const params = new URLSearchParams({
        access_token,
        fields: 'id,name,account_id,account_status,amount_spent,balance,currency,age,business_city,business_country_code',
        limit: context.limit.toString(),
      });

      const response = await fetch(`${endpoint}?${params.toString()}`);
      const data = await response.json();
      
      if (data.error) {
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to retrieve ad accounts from Meta API',
          },
        };
      }

      return {
        success: true,
        data: data.data || [],
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to retrieve ad accounts from Meta API',
        },
      };
    }
  },
});

/**
 * Get detailed information about a specific ad account using Meta Ads MCP tool
 */
export const getAccountInfo = createTool({
  id: 'get-account-info', 
  description: 'Get detailed information about a specific Meta Ads account',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX)'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
  }),
  outputSchema: z.object({
    id: z.string().optional(),
    name: z.string().optional(),
    account_id: z.string().optional(),
    account_status: z.number().optional(),
    amount_spent: z.string().optional(),
    balance: z.string().optional(),
    currency: z.string().optional(),
    age: z.number().optional(),
    business_city: z.string().optional(),
    business_country_code: z.string().optional(),
    timezone_name: z.string().optional(),
    dsa_required: z.boolean().optional(),
    dsa_compliance_note: z.string().optional(),
    error: z.object({
      message: z.string(),
      details: z.string().optional(),
      accessible_accounts: z.array(z.object({
        id: z.string(),
        name: z.string(),
      })).optional(),
      total_accessible_accounts: z.number().optional(),
      suggestion: z.string().optional(),
    }).optional(),
    success: z.boolean(),
  }),
  execute: async ({ context }) => {
    try {
      if (!context.account_id) {
        return {
          success: false,
          error: {
            message: 'Account ID is required',
            details: 'Please specify an account_id parameter',
            suggestion: 'Use account_id="act_123456789" or account_id="123456789"',
          },
        };
      }

      // Get access token from context or stored credentials
      let access_token = context.access_token;
      
      if (!access_token) {
        const storedCredentials = getCredentials(context.session_id);
        if (!storedCredentials) {
          return {
            success: false,
            error: {
              message: 'No access token provided and no valid stored credentials found',
              details: 'Please provide an access_token or store credentials using storeCredentials()',
            },
          };
        }
        access_token = storedCredentials.access_token;
      }

      // Ensure account_id has the 'act_' prefix for API compatibility
      let account_id = context.account_id;
      if (!account_id.startsWith('act_')) {
        account_id = `act_${account_id}`;
      }

      // Direct call to Meta Graph API
      const apiVersion = META_CONFIG.API_VERSION;
      const endpoint = `https://graph.facebook.com/${apiVersion}/${account_id}`;
      
      const params = new URLSearchParams({
        access_token,
        fields: 'id,name,account_id,account_status,amount_spent,balance,currency,age,business_city,business_country_code,timezone_name',
      });

      const response = await fetch(`${endpoint}?${params.toString()}`);
      const data = await response.json();
      
      if (data.error) {
        // If access was denied, try to get accessible accounts for helpful error message
        if (data.error.message && (
          data.error.message.toLowerCase().includes('access') || 
          data.error.message.toLowerCase().includes('permission') ||
          data.error.code === 190 || // Invalid token
          data.error.code === 10 // Application does not have permission
        )) {
          try {
            // Get accessible accounts
            const accessibleEndpoint = `https://graph.facebook.com/${apiVersion}/me/adaccounts`;
            const accessibleParams = new URLSearchParams({
              access_token,
              fields: 'id,name,account_id,account_status,amount_spent,balance,currency,age,business_city,business_country_code',
              limit: '50',
            });

            const accessibleResponse = await fetch(`${accessibleEndpoint}?${accessibleParams.toString()}`);
            const accessibleData = await accessibleResponse.json();
            
            if (accessibleData.data && accessibleData.data.length > 0) {
              const accessible_accounts = accessibleData.data.slice(0, 10).map((acc: any) => ({
                id: acc.id,
                name: acc.name,
              }));

              return {
                success: false,
                error: {
                  message: `Account ${context.account_id} is not accessible to your user account`,
                  details: 'This account either doesn\'t exist or you don\'t have permission to access it',
                  accessible_accounts,
                  total_accessible_accounts: accessibleData.data.length,
                  suggestion: 'Try using one of the accessible account IDs listed above',
                },
              };
            }
          } catch {
            // If we can't get accessible accounts, just return the original error
          }
        }
        
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to retrieve account information from Meta API',
          },
        };
      }

      // Add DSA requirement detection for European accounts
      let result_data = { ...data };
      if (data.business_country_code) {
        const european_countries = ['DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'IE', 'DK', 'SE', 'FI', 'NO'];
        if (european_countries.includes(data.business_country_code)) {
          result_data.dsa_required = true;
          result_data.dsa_compliance_note = 'This account is subject to European DSA (Digital Services Act) requirements';
        } else {
          result_data.dsa_required = false;
          result_data.dsa_compliance_note = 'This account is not subject to European DSA requirements';
        }
      }

      return {
        success: true,
        ...result_data,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to retrieve account information from Meta API',
        },
      };
    }
  },
});

/**
 * Store Meta API credentials for a session
 */
export const setMetaCredentials = createTool({
  id: 'set-meta-credentials',
  description: 'Store Meta API credentials temporarily for use in other tools',
  inputSchema: z.object({
    session_id: z.string().describe('Unique session ID'),
    access_token: z.string().describe('Meta API access token'),
    expires_in: z.number().optional().describe('Token expiration time in seconds (default: 3600)'),
    user_id: z.string().optional().describe('Meta user ID'),
    app_id: z.string().optional().describe('Meta App ID (uses env var if not provided)'),
    api_version: z.string().optional().describe('Meta API version (uses env var if not provided)'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
    expires_at: z.number().optional(),
  }),
  execute: async ({ context }) => {
    try {
      const expires_in = context.expires_in || 3600; // Default 1 hour
      const expires_at = Date.now() + (expires_in * 1000);
      
      storeCredentials(context.session_id, {
        access_token: context.access_token,
        expires_at,
        user_id: context.user_id,
        app_id: context.app_id || META_CONFIG.APP_ID,
        api_version: context.api_version || META_CONFIG.API_VERSION,
      });

      return {
        success: true,
        message: 'Credentials stored successfully',
        expires_at,
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to store credentials',
      };
    }
  },
});

/**
 * Clear stored credentials for a session
 */
export const clearMetaCredentials = createTool({
  id: 'clear-meta-credentials',
  description: 'Clear stored Meta API credentials for a session',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to clear credentials for'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async ({ context }) => {
    try {
      clearCredentials(context.session_id);
      return {
        success: true,
        message: 'Credentials cleared successfully',
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Failed to clear credentials',
      };
    }
  },
});
