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
 * Search for pages by name within an account
 */
export const searchPagesByName = createTool({
  id: 'search-pages-by-name',
  description: 'Search for pages by name within an account',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX)'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    search_term: z.string().optional().describe('Search term to find pages by name (optional - returns all pages if not provided)'),
  }),
  outputSchema: z.object({
    data: z.array(z.object({
      id: z.string(),
      name: z.string(),
      source: z.string().optional(),
      username: z.string().optional(),
      category: z.string().optional(),
      fan_count: z.number().optional(),
      link: z.string().optional(),
      verification_status: z.string().optional(),
    })),
    search_term: z.string().optional(),
    total_found: z.number().optional(),
    total_available: z.number().optional(),
    note: z.string().optional(),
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
            data: [],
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
          data: [],
          error: {
            message: 'No account ID provided',
            details: 'Please specify an account_id parameter',
          },
        };
      }

      // Call the core function
      const result = await searchPagesByNameCore(access_token, context.account_id, context.search_term);
      return result;
    } catch (error) {
      return {
        success: false,
        data: [],
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to search pages by name',
        },
      };
    }
  },
});

/**
 * Get pages associated with a Meta Ads account
 */
export const getAccountPages = createTool({
  id: 'get-account-pages',
  description: 'Get pages associated with a Meta Ads account',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX) or "me" for user pages'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
  }),
  outputSchema: z.object({
    data: z.array(z.object({
      id: z.string(),
      name: z.string().optional(),
      username: z.string().optional(),
      category: z.string().optional(),
      fan_count: z.number().optional(),
      link: z.string().optional(),
      verification_status: z.string().optional(),
      error: z.string().optional(),
    })),
    total_pages_found: z.number().optional(),
    message: z.string().optional(),
    suggestion: z.string().optional(),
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
            data: [],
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
          data: [],
          error: {
            message: 'No account ID provided',
            details: 'Please specify an account_id parameter',
          },
        };
      }

      // Handle special case for 'me'
      if (context.account_id === 'me') {
        try {
          const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/me/accounts`;
          const params = new URLSearchParams({
            access_token,
            fields: 'id,name,username,category,fan_count,link,verification_status,picture',
          });

          const response = await fetch(`${endpoint}?${params.toString()}`);
          const user_pages_data = await response.json();

          if (user_pages_data.error) {
            return {
              success: false,
              data: [],
              error: {
                message: user_pages_data.error.message || 'Failed to get user pages',
                details: user_pages_data.error.error_user_msg || 'Could not retrieve user pages',
              },
            };
          }

          return {
            success: true,
            data: user_pages_data.data || [],
            total_pages_found: user_pages_data.data?.length || 0,
          };
        } catch (error) {
          return {
            success: false,
            data: [],
            error: {
              message: 'Failed to get user pages',
              details: error instanceof Error ? error.message : 'Unknown error occurred',
            },
          };
        }
      }

      // Ensure account_id has the 'act_' prefix for regular accounts
      let account_id = context.account_id;
      if (!account_id.startsWith('act_')) {
        account_id = `act_${account_id}`;
      }

      try {
        // Collect all page IDs from multiple approaches
        const all_page_ids = new Set<string>();

        // Approach 1: Get user's personal pages (broad scope)
        try {
          const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/me/accounts`;
          const params = new URLSearchParams({
            access_token,
            fields: 'id,name,username,category,fan_count,link,verification_status,picture',
          });

          const response = await fetch(`${endpoint}?${params.toString()}`);
          const user_pages_data = await response.json();

          if (user_pages_data.data) {
            for (const page of user_pages_data.data) {
              if (page.id) {
                all_page_ids.add(page.id);
              }
            }
          }
        } catch {
          // Ignore errors from this approach
        }

        // Approach 2: Try business manager pages
        try {
          // Strip 'act_' prefix to get raw account ID for business endpoints
          const raw_account_id = account_id.replace('act_', '');
          const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${raw_account_id}/owned_pages`;
          const params = new URLSearchParams({
            access_token,
            fields: 'id,name,username,category,fan_count,link,verification_status,picture',
          });

          const response = await fetch(`${endpoint}?${params.toString()}`);
          const business_pages_data = await response.json();

          if (business_pages_data.data) {
            for (const page of business_pages_data.data) {
              if (page.id) {
                all_page_ids.add(page.id);
              }
            }
          }
        } catch {
          // Ignore errors from this approach
        }

        // Approach 3: Try ad account client pages
        try {
          const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${account_id}/client_pages`;
          const params = new URLSearchParams({
            access_token,
            fields: 'id,name,username,category,fan_count,link,verification_status,picture',
          });

          const response = await fetch(`${endpoint}?${params.toString()}`);
          const client_pages_data = await response.json();

          if (client_pages_data.data) {
            for (const page of client_pages_data.data) {
              if (page.id) {
                all_page_ids.add(page.id);
              }
            }
          }
        } catch {
          // Ignore errors from this approach
        }

        // Approach 4: Extract page IDs from all ad creatives (broader creative search)
        try {
          const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${account_id}/adcreatives`;
          const params = new URLSearchParams({
            access_token,
            fields: 'id,name,object_story_spec,link_url,call_to_action,image_hash',
            limit: '100',
          });

          const response = await fetch(`${endpoint}?${params.toString()}`);
          const creatives_data = await response.json();

          if (creatives_data.data) {
            for (const creative of creatives_data.data) {
              if (creative.object_story_spec && creative.object_story_spec.page_id) {
                all_page_ids.add(creative.object_story_spec.page_id);
              }
            }
          }
        } catch {
          // Ignore errors from this approach
        }

        // Approach 5: Get active ads and extract page IDs from creatives
        try {
          const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${account_id}/ads`;
          const params = new URLSearchParams({
            access_token,
            fields: 'creative{object_story_spec{page_id},link_url,call_to_action}',
            limit: '100',
          });

          const response = await fetch(`${endpoint}?${params.toString()}`);
          const ads_data = await response.json();

          if (ads_data.data) {
            for (const ad of ads_data.data) {
              if (ad.creative && ad.creative.object_story_spec && ad.creative.object_story_spec.page_id) {
                all_page_ids.add(ad.creative.object_story_spec.page_id);
              }
            }
          }
        } catch {
          // Ignore errors from this approach
        }

        // Approach 6: Extract page IDs from tracking_specs in ads (most reliable)
        try {
          const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${account_id}/ads`;
          const params = new URLSearchParams({
            access_token,
            fields: 'id,name,status,creative,tracking_specs',
            limit: '100',
          });

          const response = await fetch(`${endpoint}?${params.toString()}`);
          const tracking_ads_data = await response.json();

          if (tracking_ads_data.data) {
            for (const ad of tracking_ads_data.data) {
              const tracking_specs = ad.tracking_specs;
              if (Array.isArray(tracking_specs)) {
                for (const spec of tracking_specs) {
                  if (typeof spec === 'object' && spec.page) {
                    const page_list = spec.page;
                    if (Array.isArray(page_list)) {
                      for (const page_id of page_list) {
                        if (typeof page_id === 'string' || typeof page_id === 'number') {
                          const page_id_str = String(page_id);
                          if (/^\d+$/.test(page_id_str)) {
                            all_page_ids.add(page_id_str);
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        } catch {
          // Ignore errors from this approach
        }

        // Approach 7: Try campaigns and extract page info
        try {
          const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${account_id}/campaigns`;
          const params = new URLSearchParams({
            access_token,
            fields: 'id,name,promoted_object,objective',
            limit: '50',
          });

          const response = await fetch(`${endpoint}?${params.toString()}`);
          const campaigns_data = await response.json();

          if (campaigns_data.data) {
            for (const campaign of campaigns_data.data) {
              if (campaign.promoted_object && campaign.promoted_object.page_id) {
                all_page_ids.add(campaign.promoted_object.page_id);
              }
            }
          }
        } catch {
          // Ignore errors from this approach
        }

        // If we found any page IDs, get details for each
        if (all_page_ids.size > 0) {
          const page_details: any[] = [];

          for (const page_id of all_page_ids) {
            try {
              const page_endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${page_id}`;
              const page_params = new URLSearchParams({
                access_token,
                fields: 'id,name,username,category,fan_count,link,verification_status,picture',
              });

              const response = await fetch(`${page_endpoint}?${page_params.toString()}`);
              const page_data = await response.json();

              if (page_data.id) {
                page_details.push(page_data);
              } else {
                page_details.push({
                  id: page_id,
                  error: 'Page details not accessible',
                });
              }
            } catch (e) {
              page_details.push({
                id: page_id,
                error: `Failed to get page details: ${e instanceof Error ? e.message : 'Unknown error'}`,
              });
            }
          }

          if (page_details.length > 0) {
            return {
              success: true,
              data: page_details,
              total_pages_found: page_details.length,
            };
          }
        }

        // If all approaches failed, return empty data with a message
        return {
          success: true,
          data: [],
          message: 'No pages found associated with this account',
          suggestion: 'Create a Facebook page and connect it to this ad account, or ensure existing pages are properly connected through Business Manager',
        };
      } catch (error) {
        return {
          success: false,
          data: [],
          error: {
            message: 'Failed to get account pages',
            details: error instanceof Error ? error.message : 'Unknown error occurred',
          },
        };
      }
    } catch (error) {
      return {
        success: false,
        data: [],
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to retrieve account pages',
        },
      };
    }
  },
});

/**
 * Core logic for searching pages by name
 */
async function searchPagesByNameCore(access_token: string, account_id: string, search_term?: string): Promise<{
  success: boolean;
  data: any[];
  search_term?: string;
  total_found?: number;
  total_available?: number;
  note?: string;
  error?: {
    message: string;
    details?: string;
  };
}> {
  // Ensure account_id has the 'act_' prefix
  if (!account_id.startsWith('act_')) {
    account_id = `act_${account_id}`;
  }

  try {
    // Use the internal discovery function directly
    const page_discovery_result = await discoverPagesForAccount(account_id, access_token);

    if (!page_discovery_result.success) {
      return {
        success: true,
        data: [],
        error: {
          message: 'No pages found for this account',
          details: page_discovery_result.message || 'Page discovery failed',
        },
      };
    }

    // Create a single page result
    const page_data = {
      id: page_discovery_result.page_id!,
      name: page_discovery_result.page_name || 'Unknown',
      source: page_discovery_result.source || 'unknown',
    };

    const all_pages_data = [page_data];

    // Filter pages by search term if provided
    if (search_term) {
      const search_term_lower = search_term.toLowerCase();
      const filtered_pages = [];

      for (const page of all_pages_data) {
        const page_name = (page.name || '').toLowerCase();
        if (page_name.includes(search_term_lower)) {
          filtered_pages.push(page);
        }
      }

      return {
        success: true,
        data: filtered_pages,
        search_term,
        total_found: filtered_pages.length,
        total_available: all_pages_data.length,
      };
    } else {
      // Return all pages if no search term provided
      return {
        success: true,
        data: all_pages_data,
        total_available: all_pages_data.length,
        note: 'Use search_term parameter to filter pages by name',
      };
    }
  } catch (error) {
    return {
      success: false,
      data: [],
      error: {
        message: 'Failed to search pages by name',
        details: error instanceof Error ? error.message : 'Unknown error occurred',
      },
    };
  }
}

/**
 * Internal function to discover pages for an account using multiple approaches
 */
async function discoverPagesForAccount(account_id: string, access_token: string): Promise<{
  success: boolean;
  page_id?: string;
  page_name?: string;
  source?: string;
  message?: string;
}> {
  try {
    // Approach 1: Try client_pages endpoint
    const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${account_id}/client_pages`;
    const params = new URLSearchParams({
      access_token,
      fields: 'id,name,username,category,fan_count,link,verification_status,picture',
    });

    const response = await fetch(`${endpoint}?${params.toString()}`);
    const client_pages_data = await response.json();

    if (client_pages_data.data && client_pages_data.data.length > 0) {
      const page = client_pages_data.data[0];
      return {
        success: true,
        page_id: page.id,
        page_name: page.name || 'Unknown',
        source: 'client_pages',
      };
    }

    return {
      success: false,
      message: 'No suitable pages found for this account',
    };
  } catch (error) {
    return {
      success: false,
      message: `Error during page discovery: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}
