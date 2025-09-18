import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { getCredentials } from './accounts';

/**
 * Meta API Configuration from environment variables
 */
const META_CONFIG = {
  API_VERSION: process.env.META_API_VERSION || 'v23.0',
};

/**
 * Get ad sets for a Meta Ads account with optional filtering by campaign
 */
export const getAdsets = createTool({
  id: 'get-adsets',
  description: 'Get ad sets for a Meta Ads account with optional filtering by campaign',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX)'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    limit: z.number().default(10).describe('Maximum number of ad sets to return (default: 10)'),
    campaign_id: z.string().default('').describe('Optional campaign ID to filter by'),
  }),
  outputSchema: z.object({
    data: z.array(z.object({
      id: z.string(),
      name: z.string(),
      campaign_id: z.string().optional(),
      status: z.string().optional(),
      effective_status: z.string().optional(),
      created_time: z.string().optional(),
      updated_time: z.string().optional(),
      start_time: z.string().optional(),
      end_time: z.string().optional(),
      daily_budget: z.string().optional(),
      lifetime_budget: z.string().optional(),
      budget_remaining: z.string().optional(),
      bid_amount: z.string().optional(),
      bid_strategy: z.string().optional(),
      billing_event: z.string().optional(),
      optimization_goal: z.string().optional(),
      targeting: z.record(z.any()).optional(),
      promoted_object: z.record(z.any()).optional(),
      is_dynamic_creative: z.boolean().optional(),
    })).optional(),
    paging: z.object({
      cursors: z.object({
        before: z.string().optional(),
        after: z.string().optional(),
      }).optional(),
      next: z.string().optional(),
    }).optional(),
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
              details: 'Please provide an access_token or store credentials using setMetaCredentials',
            },
          };
        }
        access_token = storedCredentials.access_token;
      }

      if (!context.account_id) {
        return {
          success: false,
          error: {
            message: 'No account ID specified',
            details: 'Please provide an account_id parameter',
          },
        };
      }

      // Use campaign-specific endpoint if campaign_id is provided
      let endpoint: string;
      if (context.campaign_id) {
        endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.campaign_id}/adsets`;
      } else {
        endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.account_id}/adsets`;
      }

      const params = new URLSearchParams({
        access_token,
        fields: 'id,name,campaign_id,status,effective_status,created_time,updated_time,start_time,end_time,daily_budget,lifetime_budget,budget_remaining,bid_amount,bid_strategy,billing_event,optimization_goal,targeting,promoted_object,is_dynamic_creative',
        limit: context.limit.toString(),
      });

      const response = await fetch(`${endpoint}?${params.toString()}`);
      const data = await response.json();
      
      if (data.error) {
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to retrieve ad sets from Meta API',
          },
        };
      }

      return {
        success: true,
        data: data.data || [],
        paging: data.paging,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to retrieve ad sets from Meta API',
        },
      };
    }
  },
});

/**
 * Get detailed information about a specific ad set
 */
export const getAdsetDetails = createTool({
  id: 'get-adset-details',
  description: 'Get detailed information about a specific ad set',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    adset_id: z.string().describe('Meta Ads ad set ID'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
  }),
  outputSchema: z.object({
    id: z.string().optional(),
    name: z.string().optional(),
    campaign_id: z.string().optional(),
    status: z.string().optional(),
    effective_status: z.string().optional(),
    created_time: z.string().optional(),
    updated_time: z.string().optional(),
    start_time: z.string().optional(),
    end_time: z.string().optional(),
    daily_budget: z.string().optional(),
    lifetime_budget: z.string().optional(),
    budget_remaining: z.string().optional(),
    bid_amount: z.string().optional(),
    bid_strategy: z.string().optional(),
    billing_event: z.string().optional(),
    optimization_goal: z.string().optional(),
    targeting: z.record(z.any()).optional(),
    promoted_object: z.record(z.any()).optional(),
    is_dynamic_creative: z.boolean().optional(),
    frequency_control_specs: z.array(z.any()).optional(),
    destination_type: z.string().optional(),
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
              details: 'Please provide an access_token or store credentials using setMetaCredentials',
            },
          };
        }
        access_token = storedCredentials.access_token;
      }

      if (!context.adset_id) {
        return {
          success: false,
          error: {
            message: 'No ad set ID provided',
            details: 'Please specify an adset_id parameter',
          },
        };
      }

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.adset_id}`;
      
      const params = new URLSearchParams({
        access_token,
        fields: 'id,name,campaign_id,status,effective_status,created_time,updated_time,start_time,end_time,daily_budget,lifetime_budget,budget_remaining,bid_amount,bid_strategy,billing_event,optimization_goal,targeting,promoted_object,is_dynamic_creative,frequency_control_specs,destination_type',
      });

      const response = await fetch(`${endpoint}?${params.toString()}`);
      const data = await response.json();
      
      if (data.error) {
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to retrieve ad set details from Meta API',
          },
        };
      }

      return {
        success: true,
        ...data,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to retrieve ad set details from Meta API',
        },
      };
    }
  },
});

/**
 * Create a new ad set in a Meta Ads account
 */
export const createAdset = createTool({
  id: 'create-adset',
  description: 'Create a new ad set in a Meta Ads account',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX)'),
    campaign_id: z.string().describe('Meta Ads campaign ID this ad set belongs to'),
    name: z.string().describe('Ad set name'),
    optimization_goal: z.string().describe('Conversion optimization goal (e.g., LINK_CLICKS, REACH, CONVERSIONS, APP_INSTALLS)'),
    billing_event: z.string().describe('How you\'re charged (e.g., IMPRESSIONS, LINK_CLICKS)'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    status: z.string().default('PAUSED').describe('Initial ad set status (default: PAUSED)'),
    daily_budget: z.number().optional().describe('Daily budget in account currency (in cents) as a number'),
    lifetime_budget: z.number().optional().describe('Lifetime budget in account currency (in cents) as a number'),
    targeting: z.record(z.any()).optional().describe('Targeting specifications including age, location, interests, etc. Use targeting_automation.advantage_audience=1 for automatic audience finding'),
    bid_amount: z.number().optional().describe('Bid amount in account currency (in cents)'),
    bid_strategy: z.string().optional().describe('Bid strategy (e.g., LOWEST_COST, LOWEST_COST_WITH_BID_CAP)'),
    start_time: z.string().optional().describe('Start time in ISO 8601 format (e.g., 2023-12-01T12:00:00-0800)'),
    end_time: z.string().optional().describe('End time in ISO 8601 format'),
    promoted_object: z.record(z.any()).optional().describe('Mobile app configuration for APP_INSTALLS campaigns. Required fields: application_id, object_store_url'),
    destination_type: z.string().optional().describe('Where users are directed after clicking the ad (e.g., APP_STORE, DEEPLINK, APP_INSTALL, ON_AD)'),
    is_dynamic_creative: z.boolean().optional().describe('Enable Dynamic Creative for this ad set (required when using dynamic creatives)'),
  }),
  outputSchema: z.object({
    id: z.string().optional(),
    success: z.boolean(),
    error: z.object({
      message: z.string(),
      details: z.string().optional(),
      params_sent: z.record(z.any()).optional(),
    }).optional(),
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
              details: 'Please provide an access_token or store credentials using setMetaCredentials',
            },
          };
        }
        access_token = storedCredentials.access_token;
      }

      // Check required parameters
      if (!context.account_id) {
        return {
          success: false,
          error: {
            message: 'No account ID provided',
            details: 'Please specify an account_id parameter',
          },
        };
      }

      if (!context.campaign_id) {
        return {
          success: false,
          error: {
            message: 'No campaign ID provided',
            details: 'Please specify a campaign_id parameter',
          },
        };
      }

      if (!context.name) {
        return {
          success: false,
          error: {
            message: 'No ad set name provided',
            details: 'Please specify a name parameter',
          },
        };
      }

      if (!context.optimization_goal) {
        return {
          success: false,
          error: {
            message: 'No optimization goal provided',
            details: 'Please specify an optimization_goal parameter (e.g., LINK_CLICKS, REACH, CONVERSIONS)',
          },
        };
      }

      if (!context.billing_event) {
        return {
          success: false,
          error: {
            message: 'No billing event provided',
            details: 'Please specify a billing_event parameter (e.g., IMPRESSIONS, LINK_CLICKS)',
          },
        };
      }

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.account_id}/adsets`;
      
      const formData = new FormData();
      formData.append('access_token', access_token);
      formData.append('campaign_id', context.campaign_id);
      formData.append('name', context.name);
      formData.append('optimization_goal', context.optimization_goal);
      formData.append('billing_event', context.billing_event);
      formData.append('status', context.status);

      // Add budget parameters
      if (context.daily_budget !== undefined) {
        formData.append('daily_budget', context.daily_budget.toString());
      }
      if (context.lifetime_budget !== undefined) {
        formData.append('lifetime_budget', context.lifetime_budget.toString());
      }

      // Add targeting if provided
      if (context.targeting) {
        formData.append('targeting', JSON.stringify(context.targeting));
      }

      // Add optional parameters
      if (context.bid_amount !== undefined) {
        formData.append('bid_amount', context.bid_amount.toString());
      }
      if (context.bid_strategy) {
        formData.append('bid_strategy', context.bid_strategy);
      }
      if (context.start_time) {
        formData.append('start_time', context.start_time);
      }
      if (context.end_time) {
        formData.append('end_time', context.end_time);
      }
      if (context.promoted_object) {
        formData.append('promoted_object', JSON.stringify(context.promoted_object));
      }
      if (context.destination_type) {
        formData.append('destination_type', context.destination_type);
      }
      if (context.is_dynamic_creative !== undefined) {
        formData.append('is_dynamic_creative', context.is_dynamic_creative.toString());
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      
      if (data.error) {
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to create ad set',
            params_sent: Object.fromEntries(formData.entries()),
          },
        };
      }

      return {
        success: true,
        id: data.id,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to create ad set via Meta API',
        },
      };
    }
  },
});

/**
 * Update an ad set with new settings including frequency caps and budgets
 */
export const updateAdset = createTool({
  id: 'update-adset',
  description: 'Update an ad set with new settings including frequency caps and budgets',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    adset_id: z.string().describe('Meta Ads ad set ID'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    frequency_control_specs: z.array(z.record(z.any())).optional().describe('List of frequency control specifications (e.g. [{"event": "IMPRESSIONS", "interval_days": 7, "max_frequency": 3}])'),
    bid_strategy: z.string().optional().describe('Bid strategy (e.g., LOWEST_COST_WITH_BID_CAP)'),
    bid_amount: z.number().optional().describe('Bid amount in account currency (in cents)'),
    status: z.string().optional().describe('Update ad set status (ACTIVE, PAUSED, etc.)'),
    targeting: z.record(z.any()).optional().describe('Complete targeting specifications (will replace existing targeting)'),
    optimization_goal: z.string().optional().describe('Conversion optimization goal (e.g., LINK_CLICKS, CONVERSIONS, APP_INSTALLS, etc.)'),
    daily_budget: z.number().optional().describe('Daily budget in account currency (in cents) as a number'),
    lifetime_budget: z.number().optional().describe('Lifetime budget in account currency (in cents) as a number'),
    is_dynamic_creative: z.boolean().optional().describe('Enable/disable Dynamic Creative for this ad set'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    error: z.object({
      message: z.string(),
      details: z.string().optional(),
    }).optional(),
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
              details: 'Please provide an access_token or store credentials using setMetaCredentials',
            },
          };
        }
        access_token = storedCredentials.access_token;
      }

      if (!context.adset_id) {
        return {
          success: false,
          error: {
            message: 'Ad set ID is required',
            details: 'Please specify an adset_id parameter',
          },
        };
      }

      const formData = new FormData();
      formData.append('access_token', access_token);

      let hasParams = false;

      if (context.frequency_control_specs) {
        formData.append('frequency_control_specs', JSON.stringify(context.frequency_control_specs));
        hasParams = true;
      }

      if (context.bid_strategy) {
        formData.append('bid_strategy', context.bid_strategy);
        hasParams = true;
      }

      if (context.bid_amount !== undefined) {
        formData.append('bid_amount', context.bid_amount.toString());
        hasParams = true;
      }

      if (context.status) {
        formData.append('status', context.status);
        hasParams = true;
      }

      if (context.targeting) {
        formData.append('targeting', JSON.stringify(context.targeting));
        hasParams = true;
      }

      if (context.optimization_goal) {
        formData.append('optimization_goal', context.optimization_goal);
        hasParams = true;
      }

      if (context.daily_budget !== undefined) {
        formData.append('daily_budget', context.daily_budget.toString());
        hasParams = true;
      }

      if (context.lifetime_budget !== undefined) {
        formData.append('lifetime_budget', context.lifetime_budget.toString());
        hasParams = true;
      }

      if (context.is_dynamic_creative !== undefined) {
        formData.append('is_dynamic_creative', context.is_dynamic_creative.toString());
        hasParams = true;
      }

      if (!hasParams) {
        return {
          success: false,
          error: {
            message: 'No update parameters provided',
            details: 'Provide at least one parameter to update',
          },
        };
      }

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.adset_id}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      
      if (data.error) {
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to update ad set',
          },
        };
      }

      return {
        success: true,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to update ad set via Meta API',
        },
      };
    }
  },
});
