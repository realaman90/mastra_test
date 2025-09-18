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
 * Get campaigns for a Meta Ads account with optional filtering
 */
export const getCampaigns = createTool({
  id: 'get-campaigns',
  description: 'Get campaigns for a Meta Ads account with optional filtering',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX)'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    limit: z.number().default(10).describe('Maximum number of campaigns to return (default: 10)'),
    status_filter: z.string().default('').describe('Filter by effective status (e.g., ACTIVE, PAUSED, ARCHIVED). Leave empty for all statuses'),
    after: z.string().default('').describe('Pagination cursor to get the next set of results'),
  }),
  outputSchema: z.object({
    data: z.array(z.object({
      id: z.string(),
      name: z.string(),
      objective: z.string().optional(),
      status: z.string().optional(),
      effective_status: z.string().optional(),
      created_time: z.string().optional(),
      updated_time: z.string().optional(),
      start_time: z.string().optional(),
      stop_time: z.string().optional(),
      daily_budget: z.string().optional(),
      lifetime_budget: z.string().optional(),
      budget_remaining: z.string().optional(),
      spend_cap: z.string().optional(),
      bid_strategy: z.string().optional(),
      buying_type: z.string().optional(),
      campaign_budget_optimization: z.string().optional(),
      special_ad_categories: z.array(z.string()).optional(),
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

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.account_id}/campaigns`;
      
      const params = new URLSearchParams({
        access_token,
        fields: 'id,name,objective,status,effective_status,created_time,updated_time,start_time,stop_time,daily_budget,lifetime_budget,budget_remaining,spend_cap,bid_strategy,buying_type,campaign_budget_optimization,special_ad_categories',
        limit: context.limit.toString(),
      });

      if (context.status_filter) {
        params.append('filtering', JSON.stringify([{
          field: 'effective_status',
          operator: 'IN',
          value: [context.status_filter]
        }]));
      }

      if (context.after) {
        params.append('after', context.after);
      }

      const response = await fetch(`${endpoint}?${params.toString()}`);
      const data = await response.json();
      
      if (data.error) {
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to retrieve campaigns from Meta API',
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
          details: 'Failed to retrieve campaigns from Meta API',
        },
      };
    }
  },
});

/**
 * Get detailed information about a specific campaign
 */
export const getCampaignDetails = createTool({
  id: 'get-campaign-details',
  description: 'Get detailed information about a specific campaign',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    campaign_id: z.string().describe('Meta Ads campaign ID'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
  }),
  outputSchema: z.object({
    id: z.string().optional(),
    name: z.string().optional(),
    objective: z.string().optional(),
    status: z.string().optional(),
    effective_status: z.string().optional(),
    created_time: z.string().optional(),
    updated_time: z.string().optional(),
    start_time: z.string().optional(),
    stop_time: z.string().optional(),
    daily_budget: z.string().optional(),
    lifetime_budget: z.string().optional(),
    budget_remaining: z.string().optional(),
    spend_cap: z.string().optional(),
    bid_strategy: z.string().optional(),
    buying_type: z.string().optional(),
    campaign_budget_optimization: z.string().optional(),
    special_ad_categories: z.array(z.string()).optional(),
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

      if (!context.campaign_id) {
        return {
          success: false,
          error: {
            message: 'No campaign ID provided',
            details: 'Please specify a campaign_id parameter',
          },
        };
      }

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.campaign_id}`;
      
      const params = new URLSearchParams({
        access_token,
        fields: 'id,name,objective,status,effective_status,created_time,updated_time,start_time,stop_time,daily_budget,lifetime_budget,budget_remaining,spend_cap,bid_strategy,buying_type,campaign_budget_optimization,special_ad_categories',
      });

      const response = await fetch(`${endpoint}?${params.toString()}`);
      const data = await response.json();
      
      if (data.error) {
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to retrieve campaign details from Meta API',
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
          details: 'Failed to retrieve campaign details from Meta API',
        },
      };
    }
  },
});

/**
 * Create a new campaign in a Meta Ads account
 */
export const createCampaign = createTool({
  id: 'create-campaign',
  description: 'Create a new campaign in a Meta Ads account',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX)'),
    name: z.string().describe('Campaign name'),
    objective: z.string().describe('Campaign objective (ODAX, outcome-based). Must be one of: OUTCOME_AWARENESS, OUTCOME_TRAFFIC, OUTCOME_ENGAGEMENT, OUTCOME_LEADS, OUTCOME_SALES, OUTCOME_APP_PROMOTION'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    status: z.string().default('PAUSED').describe('Initial campaign status (default: PAUSED)'),
    special_ad_categories: z.array(z.string()).optional().describe('List of special ad categories if applicable'),
    daily_budget: z.number().optional().describe('Daily budget in account currency (in cents) as a number (only used if use_adset_level_budgets=false)'),
    lifetime_budget: z.number().optional().describe('Lifetime budget in account currency (in cents) as a number (only used if use_adset_level_budgets=false)'),
    buying_type: z.string().optional().describe('Buying type (e.g., AUCTION)'),
    bid_strategy: z.string().optional().describe('Bid strategy. Must be one of: LOWEST_COST_WITHOUT_CAP, LOWEST_COST_WITH_BID_CAP, COST_CAP, LOWEST_COST_WITH_MIN_ROAS'),
    bid_cap: z.number().optional().describe('Bid cap in account currency (in cents) as a number'),
    spend_cap: z.number().optional().describe('Spending limit for the campaign in account currency (in cents) as a number'),
    campaign_budget_optimization: z.boolean().optional().describe('Whether to enable campaign budget optimization (only used if use_adset_level_budgets=false)'),
    use_adset_level_budgets: z.boolean().default(false).describe('If true, budgets will be set at the ad set level instead of campaign level (default: false)'),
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

      if (!context.name) {
        return {
          success: false,
          error: {
            message: 'No campaign name provided',
            details: 'Please specify a name parameter',
          },
        };
      }

      if (!context.objective) {
        return {
          success: false,
          error: {
            message: 'No campaign objective provided',
            details: 'Please specify an objective parameter (e.g., OUTCOME_AWARENESS, OUTCOME_TRAFFIC, OUTCOME_LEADS, OUTCOME_SALES)',
          },
        };
      }

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.account_id}/campaigns`;
      
      const formData = new FormData();
      formData.append('access_token', access_token);
      formData.append('name', context.name);
      formData.append('objective', context.objective);
      formData.append('status', context.status);

      // Add special ad categories if provided
      if (context.special_ad_categories) {
        formData.append('special_ad_categories', JSON.stringify(context.special_ad_categories));
      }

      // Add budget parameters if not using ad set level budgets
      if (!context.use_adset_level_budgets) {
        if (context.daily_budget !== undefined) {
          formData.append('daily_budget', context.daily_budget.toString());
        }
        if (context.lifetime_budget !== undefined) {
          formData.append('lifetime_budget', context.lifetime_budget.toString());
        }
        if (context.campaign_budget_optimization !== undefined) {
          formData.append('campaign_budget_optimization', context.campaign_budget_optimization.toString());
        }
      }

      // Add optional parameters
      if (context.buying_type) {
        formData.append('buying_type', context.buying_type);
      }
      if (context.bid_strategy) {
        formData.append('bid_strategy', context.bid_strategy);
      }
      if (context.bid_cap !== undefined) {
        formData.append('bid_cap', context.bid_cap.toString());
      }
      if (context.spend_cap !== undefined) {
        formData.append('spend_cap', context.spend_cap.toString());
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
            details: data.error.error_user_msg || data.error.message || 'Failed to create campaign',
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
          details: 'Failed to create campaign via Meta API',
        },
      };
    }
  },
});

/**
 * Update an existing campaign in a Meta Ads account
 */
export const updateCampaign = createTool({
  id: 'update-campaign',
  description: 'Update an existing campaign in a Meta Ads account',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    campaign_id: z.string().describe('Meta Ads campaign ID'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    name: z.string().optional().describe('New campaign name'),
    status: z.string().optional().describe('New campaign status (e.g., ACTIVE, PAUSED)'),
    special_ad_categories: z.array(z.string()).optional().describe('List of special ad categories if applicable'),
    daily_budget: z.number().optional().describe('New daily budget in account currency (in cents) as a number'),
    lifetime_budget: z.number().optional().describe('New lifetime budget in account currency (in cents) as a number'),
    bid_strategy: z.string().optional().describe('New bid strategy'),
    bid_cap: z.number().optional().describe('New bid cap in account currency (in cents) as a number'),
    spend_cap: z.number().optional().describe('New spending limit for the campaign in account currency (in cents) as a number'),
    campaign_budget_optimization: z.boolean().optional().describe('Enable/disable campaign budget optimization'),
    objective: z.string().optional().describe('New campaign objective (Note: May not always be updatable)'),
    use_adset_level_budgets: z.boolean().optional().describe('If true, removes campaign-level budgets to switch to ad set level budgets'),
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

      if (!context.campaign_id) {
        return {
          success: false,
          error: {
            message: 'Campaign ID is required',
            details: 'Please specify a campaign_id parameter',
          },
        };
      }

      const formData = new FormData();
      formData.append('access_token', access_token);

      let hasParams = false;

      if (context.name) {
        formData.append('name', context.name);
        hasParams = true;
      }

      if (context.status) {
        formData.append('status', context.status);
        hasParams = true;
      }

      if (context.special_ad_categories) {
        formData.append('special_ad_categories', JSON.stringify(context.special_ad_categories));
        hasParams = true;
      }

      if (!context.use_adset_level_budgets) {
        if (context.daily_budget !== undefined) {
          formData.append('daily_budget', context.daily_budget.toString());
          hasParams = true;
        }
        if (context.lifetime_budget !== undefined) {
          formData.append('lifetime_budget', context.lifetime_budget.toString());
          hasParams = true;
        }
        if (context.campaign_budget_optimization !== undefined) {
          formData.append('campaign_budget_optimization', context.campaign_budget_optimization.toString());
          hasParams = true;
        }
      }

      if (context.bid_strategy) {
        formData.append('bid_strategy', context.bid_strategy);
        hasParams = true;
      }

      if (context.bid_cap !== undefined) {
        formData.append('bid_cap', context.bid_cap.toString());
        hasParams = true;
      }

      if (context.spend_cap !== undefined) {
        formData.append('spend_cap', context.spend_cap.toString());
        hasParams = true;
      }

      if (context.objective) {
        formData.append('objective', context.objective);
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

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.campaign_id}`;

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
            details: data.error.error_user_msg || data.error.message || 'Failed to update campaign',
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
          details: 'Failed to update campaign via Meta API',
        },
      };
    }
  },
});
