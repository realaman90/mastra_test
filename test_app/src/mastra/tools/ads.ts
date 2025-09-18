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
 * Get ads for a Meta Ads account with optional filtering
 */
export const getAds = createTool({
  id: 'get-ads',
  description: 'Get ads for a Meta Ads account with optional filtering by campaign or ad set',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX)'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    limit: z.number().default(10).describe('Maximum number of ads to return (default: 10)'),
    campaign_id: z.string().default('').describe('Optional campaign ID to filter by'),
    adset_id: z.string().default('').describe('Optional ad set ID to filter by'),
  }),
  outputSchema: z.object({
    data: z.array(z.object({
      id: z.string(),
      name: z.string(),
      adset_id: z.string().optional(),
      campaign_id: z.string().optional(),
      status: z.string(),
      creative: z.record(z.any()).optional(),
      created_time: z.string().optional(),
      updated_time: z.string().optional(),
      bid_amount: z.string().optional(),
      conversion_domain: z.string().optional(),
      tracking_specs: z.array(z.any()).optional(),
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

      // Prioritize adset_id over campaign_id - use adset-specific endpoint
      let endpoint: string;
      if (context.adset_id) {
        endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.adset_id}/ads`;
      } else if (context.campaign_id) {
        endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.campaign_id}/ads`;
      } else {
        endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.account_id}/ads`;
      }

      const params = new URLSearchParams({
        access_token,
        fields: 'id,name,adset_id,campaign_id,status,creative,created_time,updated_time,bid_amount,conversion_domain,tracking_specs',
        limit: context.limit.toString(),
      });

      const response = await fetch(`${endpoint}?${params.toString()}`);
      const data = await response.json();
      
      if (data.error) {
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to retrieve ads from Meta API',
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
          details: 'Failed to retrieve ads from Meta API',
        },
      };
    }
  },
});

/**
 * Get detailed information about a specific ad
 */
export const getAdDetails = createTool({
  id: 'get-ad-details',
  description: 'Get detailed information about a specific ad',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    ad_id: z.string().describe('Meta Ads ad ID'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
  }),
  outputSchema: z.object({
    id: z.string().optional(),
    name: z.string().optional(),
    adset_id: z.string().optional(),
    campaign_id: z.string().optional(),
    status: z.string().optional(),
    creative: z.record(z.any()).optional(),
    created_time: z.string().optional(),
    updated_time: z.string().optional(),
    bid_amount: z.string().optional(),
    conversion_domain: z.string().optional(),
    tracking_specs: z.array(z.any()).optional(),
    preview_shareable_link: z.string().optional(),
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

      if (!context.ad_id) {
        return {
          success: false,
          error: {
            message: 'No ad ID provided',
            details: 'Please specify an ad_id parameter',
          },
        };
      }

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.ad_id}`;
      
      const params = new URLSearchParams({
        access_token,
        fields: 'id,name,adset_id,campaign_id,status,creative,created_time,updated_time,bid_amount,conversion_domain,tracking_specs,preview_shareable_link',
      });

      const response = await fetch(`${endpoint}?${params.toString()}`);
      const data = await response.json();
      
      if (data.error) {
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to retrieve ad details from Meta API',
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
          details: 'Failed to retrieve ad details from Meta API',
        },
      };
    }
  },
});

/**
 * Create a new ad with an existing creative
 */
export const createAd = createTool({
  id: 'create-ad',
  description: 'Create a new ad with an existing creative',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX)'),
    name: z.string().describe('Ad name'),
    adset_id: z.string().describe('Ad set ID where this ad will be placed'),
    creative_id: z.string().describe('ID of an existing creative to use'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    status: z.string().default('PAUSED').describe('Initial ad status (default: PAUSED)'),
    bid_amount: z.number().optional().describe('Optional bid amount in account currency (in cents)'),
    tracking_specs: z.array(z.record(z.any())).optional().describe('Optional tracking specifications for pixel events'),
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
            message: 'No ad name provided',
            details: 'Please specify a name parameter',
          },
        };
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

      if (!context.creative_id) {
        return {
          success: false,
          error: {
            message: 'No creative ID provided',
            details: 'Please specify a creative_id parameter',
          },
        };
      }

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.account_id}/ads`;
      
      const formData = new FormData();
      formData.append('access_token', access_token);
      formData.append('name', context.name);
      formData.append('adset_id', context.adset_id);
      formData.append('creative', JSON.stringify({ creative_id: context.creative_id }));
      formData.append('status', context.status);

      // Add bid amount if provided
      if (context.bid_amount !== undefined) {
        formData.append('bid_amount', context.bid_amount.toString());
      }

      // Add tracking specs if provided
      if (context.tracking_specs) {
        formData.append('tracking_specs', JSON.stringify(context.tracking_specs));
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
            details: data.error.error_user_msg || data.error.message || 'Failed to create ad',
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
          details: 'Failed to create ad via Meta API',
        },
      };
    }
  },
});

/**
 * Update an ad with new settings
 */
export const updateAd = createTool({
  id: 'update-ad',
  description: 'Update an ad with new settings',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    ad_id: z.string().describe('Meta Ads ad ID'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    status: z.string().optional().describe('Update ad status (ACTIVE, PAUSED, etc.)'),
    bid_amount: z.number().optional().describe('Bid amount in account currency (in cents)'),
    tracking_specs: z.array(z.record(z.any())).optional().describe('Optional tracking specifications for pixel events'),
    creative_id: z.string().optional().describe('ID of the creative to associate with this ad'),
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

      if (!context.ad_id) {
        return {
          success: false,
          error: {
            message: 'Ad ID is required',
            details: 'Please specify an ad_id parameter',
          },
        };
      }

      const formData = new FormData();
      formData.append('access_token', access_token);

      let hasParams = false;

      if (context.status) {
        formData.append('status', context.status);
        hasParams = true;
      }

      if (context.bid_amount !== undefined) {
        formData.append('bid_amount', context.bid_amount.toString());
        hasParams = true;
      }

      if (context.tracking_specs) {
        formData.append('tracking_specs', JSON.stringify(context.tracking_specs));
        hasParams = true;
      }

      if (context.creative_id) {
        formData.append('creative', JSON.stringify({ creative_id: context.creative_id }));
        hasParams = true;
      }

      if (!hasParams) {
        return {
          success: false,
          error: {
            message: 'No update parameters provided',
            details: 'Provide at least one of: status, bid_amount, tracking_specs, or creative_id',
          },
        };
      }

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.ad_id}`;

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
            details: data.error.error_user_msg || data.error.message || 'Failed to update ad',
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
          details: 'Failed to update ad via Meta API',
        },
      };
    }
  },
});
