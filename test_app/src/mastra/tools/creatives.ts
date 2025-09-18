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
 * Get creative details for a specific ad
 */
export const getAdCreatives = createTool({
  id: 'get-ad-creatives',
  description: 'Get creative details for a specific ad',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    ad_id: z.string().describe('Meta Ads ad ID'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
  }),
  outputSchema: z.object({
    data: z.array(z.object({
      id: z.string(),
      name: z.string().optional(),
      status: z.string().optional(),
      thumbnail_url: z.string().optional(),
      image_url: z.string().optional(),
      image_hash: z.string().optional(),
      object_story_spec: z.record(z.any()).optional(),
      asset_feed_spec: z.record(z.any()).optional(),
      image_urls_for_viewing: z.array(z.string()).optional(),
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

      if (!context.ad_id) {
        return {
          success: false,
          error: {
            message: 'No ad ID provided',
            details: 'Please specify an ad_id parameter',
          },
        };
      }

      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.ad_id}/adcreatives`;
      
      const params = new URLSearchParams({
        access_token,
        fields: 'id,name,status,thumbnail_url,image_url,image_hash,object_story_spec,asset_feed_spec',
      });

      const response = await fetch(`${endpoint}?${params.toString()}`);
      const data = await response.json();
      
      if (data.error) {
        return {
          success: false,
          error: {
            message: data.error.message || 'Meta API error',
            details: data.error.error_user_msg || data.error.message || 'Failed to retrieve ad creatives from Meta API',
          },
        };
      }

      // Add image URLs for direct viewing if available
      if (data.data) {
        for (const creative of data.data) {
          creative.image_urls_for_viewing = extractCreativeImageUrls(creative);
        }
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
          details: 'Failed to retrieve ad creatives from Meta API',
        },
      };
    }
  },
});

/**
 * Create a new ad creative using an uploaded image hash
 */
export const createAdCreative = createTool({
  id: 'create-ad-creative',
  description: 'Create a new ad creative using an uploaded image hash',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX)'),
    image_hash: z.string().describe('Hash of the uploaded image'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    name: z.string().optional().describe('Creative name'),
    page_id: z.string().optional().describe('Facebook Page ID to be used for the ad'),
    link_url: z.string().optional().describe('Destination URL for the ad'),
    message: z.string().optional().describe('Ad copy/text'),
    headline: z.string().optional().describe('Single headline for simple ads (cannot be used with headlines)'),
    headlines: z.array(z.string()).optional().describe('List of headlines for dynamic creative testing (cannot be used with headline)'),
    description: z.string().optional().describe('Single description for simple ads (cannot be used with descriptions)'),
    descriptions: z.array(z.string()).optional().describe('List of descriptions for dynamic creative testing (cannot be used with description)'),
    dynamic_creative_spec: z.record(z.any()).optional().describe('Dynamic creative optimization settings'),
    call_to_action_type: z.string().optional().describe('Call to action button type (e.g., LEARN_MORE, SIGN_UP, SHOP_NOW)'),
    instagram_actor_id: z.string().optional().describe('Optional Instagram account ID for Instagram placements'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    creative_id: z.string().optional(),
    details: z.record(z.any()).optional(),
    error: z.object({
      message: z.string(),
      details: z.string().optional(),
      suggestions: z.array(z.string()).optional(),
      creative_data_sent: z.record(z.any()).optional(),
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

      if (!context.image_hash) {
        return {
          success: false,
          error: {
            message: 'No image hash provided',
            details: 'Please specify an image_hash parameter',
          },
        };
      }

      // Ensure account_id has the 'act_' prefix
      let account_id = context.account_id;
      if (!account_id.startsWith('act_')) {
        account_id = `act_${account_id}`;
      }

      const name = context.name || `Creative ${Date.now()}`;

      // Enhanced page discovery if no page ID is provided
      let page_id = context.page_id;
      if (!page_id) {
        try {
          const pageDiscoveryResult = await discoverPagesForAccount(account_id, access_token);
          if (pageDiscoveryResult.success) {
            page_id = pageDiscoveryResult.page_id;
            console.log(`Auto-discovered page ID: ${page_id} (${pageDiscoveryResult.page_name || 'Unknown'})`);
          } else {
            return {
              success: false,
              error: {
                message: 'No page ID provided and no suitable pages found for this account',
                details: pageDiscoveryResult.message || 'Page discovery failed',
                suggestions: [
                  'Use get_account_pages to see available pages',
                  'Use search_pages_by_name to find specific pages',
                  'Provide a page_id parameter manually',
                ],
              },
            };
          }
        } catch (error) {
          return {
            success: false,
            error: {
              message: 'Error during page discovery',
              details: error instanceof Error ? error.message : 'Page discovery failed',
              suggestions: ['Please provide a page_id parameter or use get_account_pages to find available pages'],
            },
          };
        }
      }

      // Validate headline/description parameters - cannot mix simple and complex
      if (context.headline && context.headlines) {
        return {
          success: false,
          error: {
            message: 'Cannot specify both headline and headlines',
            details: 'Use headline for single headline or headlines for multiple',
          },
        };
      }

      if (context.description && context.descriptions) {
        return {
          success: false,
          error: {
            message: 'Cannot specify both description and descriptions',
            details: 'Use description for single description or descriptions for multiple',
          },
        };
      }

      // Convert simple parameters to complex format for internal processing
      const final_headlines = context.headline ? [context.headline] : context.headlines;
      const final_descriptions = context.description ? [context.description] : context.descriptions;

      // Validate dynamic creative parameters
      if (final_headlines) {
        if (final_headlines.length > 5) {
          return {
            success: false,
            error: {
              message: 'Maximum 5 headlines allowed for dynamic creatives',
            },
          };
        }
        for (let i = 0; i < final_headlines.length; i++) {
          if (final_headlines[i].length > 40) {
            return {
              success: false,
              error: {
                message: `Headline ${i + 1} exceeds 40 character limit`,
              },
            };
          }
        }
      }

      if (final_descriptions) {
        if (final_descriptions.length > 5) {
          return {
            success: false,
            error: {
              message: 'Maximum 5 descriptions allowed for dynamic creatives',
            },
          };
        }
        for (let i = 0; i < final_descriptions.length; i++) {
          if (final_descriptions[i].length > 125) {
            return {
              success: false,
              error: {
                message: `Description ${i + 1} exceeds 125 character limit`,
              },
            };
          }
        }
      }

      // Prepare the creative data
      const creative_data: any = {
        name,
      };

      // Choose between asset_feed_spec (dynamic creative) or object_story_spec (traditional)
      if (final_headlines || final_descriptions) {
        // Use asset_feed_spec for dynamic creatives
        const asset_feed_spec: any = {
          ad_formats: ['SINGLE_IMAGE'],
          images: [{ hash: context.image_hash }],
          link_urls: [{ website_url: context.link_url || 'https://facebook.com' }],
        };

        // Handle headlines
        if (final_headlines) {
          asset_feed_spec.headlines = final_headlines.map(text => ({ text }));
        }

        // Handle descriptions
        if (final_descriptions) {
          asset_feed_spec.descriptions = final_descriptions.map(text => ({ text }));
        }

        // Add message as primary_texts if provided
        if (context.message) {
          asset_feed_spec.primary_texts = [{ text: context.message }];
        }

        // Add call_to_action_types if provided
        if (context.call_to_action_type) {
          asset_feed_spec.call_to_action_types = [context.call_to_action_type];
        }

        creative_data.asset_feed_spec = asset_feed_spec;

        // For dynamic creatives, we need a simplified object_story_spec
        creative_data.object_story_spec = {
          page_id,
        };
      } else {
        // Use traditional object_story_spec for single creative
        creative_data.object_story_spec = {
          page_id,
          link_data: {
            image_hash: context.image_hash,
            link: context.link_url || 'https://facebook.com',
          },
        };

        // Add optional parameters if provided
        if (context.message) {
          creative_data.object_story_spec.link_data.message = context.message;
        }
      }

      // Add dynamic creative spec if provided
      if (context.dynamic_creative_spec) {
        creative_data.dynamic_creative_spec = context.dynamic_creative_spec;
      }

      // Only add call_to_action to object_story_spec if we're not using asset_feed_spec
      if (context.call_to_action_type && !creative_data.asset_feed_spec) {
        creative_data.object_story_spec.link_data.call_to_action = {
          type: context.call_to_action_type,
        };
      }

      if (context.instagram_actor_id) {
        creative_data.instagram_actor_id = context.instagram_actor_id;
      }

      // Prepare the API endpoint for creating a creative
      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${account_id}/adcreatives`;

      const formData = new FormData();
      formData.append('access_token', access_token);

      // Add all creative data fields to form data
      for (const [key, value] of Object.entries(creative_data)) {
        formData.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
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
            details: data.error.error_user_msg || data.error.message || 'Failed to create ad creative',
            creative_data_sent: creative_data,
          },
        };
      }

      // If successful, get more details about the created creative
      if (data.id) {
        const creative_id = data.id;
        const creative_endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${creative_id}`;
        
        const detailParams = new URLSearchParams({
          access_token,
          fields: 'id,name,status,thumbnail_url,image_url,image_hash,object_story_spec,asset_feed_spec,url_tags,link_url',
        });

        try {
          const detailResponse = await fetch(`${creative_endpoint}?${detailParams.toString()}`);
          const creative_details = await detailResponse.json();

          return {
            success: true,
            creative_id,
            details: creative_details,
          };
        } catch {
          return {
            success: true,
            creative_id,
          };
        }
      }

      return {
        success: true,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to create ad creative via Meta API',
        },
      };
    }
  },
});

/**
 * Update an existing ad creative with new content or settings
 */
export const updateAdCreative = createTool({
  id: 'update-ad-creative',
  description: 'Update an existing ad creative with new content or settings',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    creative_id: z.string().describe('Meta Ads creative ID to update'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    name: z.string().optional().describe('New creative name'),
    message: z.string().optional().describe('New ad copy/text'),
    headline: z.string().optional().describe('Single headline for simple ads (cannot be used with headlines)'),
    headlines: z.array(z.string()).optional().describe('New list of headlines for dynamic creative testing (cannot be used with headline)'),
    description: z.string().optional().describe('Single description for simple ads (cannot be used with descriptions)'),
    descriptions: z.array(z.string()).optional().describe('New list of descriptions for dynamic creative testing (cannot be used with description)'),
    dynamic_creative_spec: z.record(z.any()).optional().describe('New dynamic creative optimization settings'),
    call_to_action_type: z.string().optional().describe('New call to action button type'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    creative_id: z.string().optional(),
    details: z.record(z.any()).optional(),
    error: z.object({
      message: z.string(),
      details: z.string().optional(),
      update_data_sent: z.record(z.any()).optional(),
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
      if (!context.creative_id) {
        return {
          success: false,
          error: {
            message: 'No creative ID provided',
            details: 'Please specify a creative_id parameter',
          },
        };
      }

      // Validate headline/description parameters - cannot mix simple and complex
      if (context.headline && context.headlines) {
        return {
          success: false,
          error: {
            message: 'Cannot specify both headline and headlines',
            details: 'Use headline for single headline or headlines for multiple',
          },
        };
      }

      if (context.description && context.descriptions) {
        return {
          success: false,
          error: {
            message: 'Cannot specify both description and descriptions',
            details: 'Use description for single description or descriptions for multiple',
          },
        };
      }

      // Convert simple parameters to complex format for internal processing
      const final_headlines = context.headline ? [context.headline] : context.headlines;
      const final_descriptions = context.description ? [context.description] : context.descriptions;

      // Validate dynamic creative parameters
      if (final_headlines) {
        if (final_headlines.length > 5) {
          return {
            success: false,
            error: {
              message: 'Maximum 5 headlines allowed for dynamic creatives',
            },
          };
        }
        for (let i = 0; i < final_headlines.length; i++) {
          if (final_headlines[i].length > 40) {
            return {
              success: false,
              error: {
                message: `Headline ${i + 1} exceeds 40 character limit`,
              },
            };
          }
        }
      }

      if (final_descriptions) {
        if (final_descriptions.length > 5) {
          return {
            success: false,
            error: {
              message: 'Maximum 5 descriptions allowed for dynamic creatives',
            },
          };
        }
        for (let i = 0; i < final_descriptions.length; i++) {
          if (final_descriptions[i].length > 125) {
            return {
              success: false,
              error: {
                message: `Description ${i + 1} exceeds 125 character limit`,
              },
            };
          }
        }
      }

      // Prepare the update data
      const update_data: any = {};

      if (context.name) {
        update_data.name = context.name;
      }

      if (context.message) {
        update_data.object_story_spec = { link_data: { message: context.message } };
      }

      // Handle dynamic creative assets via asset_feed_spec
      if (final_headlines || final_descriptions || context.dynamic_creative_spec) {
        const asset_feed_spec: any = {};

        // Add required ad_formats field for dynamic creatives
        asset_feed_spec.ad_formats = ['SINGLE_IMAGE'];

        // Handle headlines
        if (final_headlines) {
          asset_feed_spec.headlines = final_headlines.map(text => ({ text }));
        }

        // Handle descriptions
        if (final_descriptions) {
          asset_feed_spec.descriptions = final_descriptions.map(text => ({ text }));
        }

        // Add message as primary_texts if provided
        if (context.message) {
          asset_feed_spec.primary_texts = [{ text: context.message }];
        }

        update_data.asset_feed_spec = asset_feed_spec;
      }

      // Add dynamic creative spec if provided
      if (context.dynamic_creative_spec) {
        update_data.dynamic_creative_spec = context.dynamic_creative_spec;
      }

      // Handle call_to_action - add to asset_feed_spec if using dynamic creative, otherwise to object_story_spec
      if (context.call_to_action_type) {
        if (update_data.asset_feed_spec) {
          update_data.asset_feed_spec.call_to_action_types = [context.call_to_action_type];
        } else {
          if (!update_data.object_story_spec) {
            update_data.object_story_spec = { link_data: {} };
          }
          update_data.object_story_spec.link_data.call_to_action = {
            type: context.call_to_action_type,
          };
        }
      }

      // Prepare the API endpoint for updating the creative
      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.creative_id}`;

      const formData = new FormData();
      formData.append('access_token', access_token);

      // Add all update data fields to form data
      for (const [key, value] of Object.entries(update_data)) {
        formData.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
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
            details: data.error.error_user_msg || data.error.message || 'Failed to update ad creative',
            update_data_sent: update_data,
          },
        };
      }

      // If successful, get more details about the updated creative
      if (data.id) {
        const creative_endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.creative_id}`;
        
        const detailParams = new URLSearchParams({
          access_token,
          fields: 'id,name,status,thumbnail_url,image_url,image_hash,object_story_spec,url_tags,link_url,dynamic_creative_spec',
        });

        try {
          const detailResponse = await fetch(`${creative_endpoint}?${detailParams.toString()}`);
          const creative_details = await detailResponse.json();

          return {
            success: true,
            creative_id: context.creative_id,
            details: creative_details,
          };
        } catch {
          return {
            success: true,
            creative_id: context.creative_id,
          };
        }
      }

      return {
        success: true,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to update ad creative via Meta API',
        },
      };
    }
  },
});

/**
 * Helper function to extract image URLs from creative for viewing
 */
function extractCreativeImageUrls(creative: any): string[] {
  const urls: string[] = [];

  // Check object_story_spec for image URLs
  if (creative.object_story_spec && creative.object_story_spec.link_data) {
    const link_data = creative.object_story_spec.link_data;
    if (link_data.picture) {
      urls.push(link_data.picture);
    }
  }

  // Check direct image_url field
  if (creative.image_url) {
    urls.push(creative.image_url);
  }

  // Check thumbnail_url as fallback
  if (creative.thumbnail_url) {
    urls.push(creative.thumbnail_url);
  }

  return urls;
}

/**
 * Helper function to discover pages for an account using multiple approaches
 */
async function discoverPagesForAccount(account_id: string, access_token: string): Promise<{
  success: boolean;
  page_id?: string;
  page_name?: string;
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
