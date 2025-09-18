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
 * Upload an image to use in Meta Ads creatives
 */
export const uploadAdImage = createTool({
  id: 'upload-ad-image',
  description: 'Upload an image to use in Meta Ads creatives',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    account_id: z.string().describe('Meta Ads account ID (format: act_XXXXXXXXX)'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
    file: z.string().optional().describe('Data URL or raw base64 string of the image (e.g., "data:image/png;base64,iVBORw0KG...")'),
    image_url: z.string().optional().describe('Direct URL to an image to fetch and upload'),
    name: z.string().optional().describe('Optional name for the image (default: filename)'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    account_id: z.string().optional(),
    name: z.string().optional(),
    image_hash: z.string().optional(),
    images_count: z.number().optional(),
    images: z.array(z.object({
      hash: z.string(),
      url: z.string().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      name: z.string().optional(),
    }).passthrough()).optional(),
    error: z.object({
      message: z.string(),
      details: z.string().optional(),
      reason: z.string().optional(),
      suggestions: z.array(z.string()).optional(),
      image_url: z.string().optional(),
    }).optional(),
    raw_response: z.record(z.any()).optional(),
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

      // Ensure we have image data
      if (!context.file && !context.image_url) {
        return {
          success: false,
          error: {
            message: 'No image data provided',
            details: 'Provide either "file" (data URL or base64) or "image_url"',
          },
        };
      }

      // Ensure account_id has the 'act_' prefix for API compatibility
      let account_id = context.account_id;
      if (!account_id.startsWith('act_')) {
        account_id = `act_${account_id}`;
      }

      // Determine encoded_image (base64 string without data URL prefix) and a sensible name
      let encoded_image = '';
      let inferred_name = context.name || '';

      if (context.file) {
        // Support data URL (e.g., data:image/png;base64,...) and raw base64
        const data_url_prefix = 'data:';
        const base64_marker = 'base64,';
        
        if (context.file.startsWith(data_url_prefix) && context.file.includes(base64_marker)) {
          const [header, base64_payload] = context.file.split(base64_marker, 2);
          encoded_image = base64_payload.trim();

          // Infer file extension from MIME type if name not provided
          if (!inferred_name) {
            // Example header: data:image/png;...
            const mime_type = header.slice(data_url_prefix.length).split(';')[0].trim();
            const extension_map: Record<string, string> = {
              'image/png': '.png',
              'image/jpeg': '.jpg',
              'image/jpg': '.jpg',
              'image/webp': '.webp',
              'image/gif': '.gif',
              'image/bmp': '.bmp',
              'image/tiff': '.tiff',
            };
            const ext = extension_map[mime_type] || '.png';
            inferred_name = `upload${ext}`;
          }
        } else {
          // Assume it's already raw base64
          encoded_image = context.file.trim();
          if (!inferred_name) {
            inferred_name = 'upload.png';
          }
        }
      } else if (context.image_url) {
        // Download image from URL
        try {
          const image_bytes = await downloadImageFromUrl(context.image_url);
          
          if (!image_bytes) {
            return {
              success: false,
              error: {
                message: 'We couldn\'t access the image at the link you provided',
                reason: 'The image link doesn\'t appear to be publicly accessible or didn\'t return any data',
                image_url: context.image_url,
                suggestions: [
                  'Double‑check that the link is public and does not require login, VPN, or IP allow‑listing',
                  'If the image is stored in a private app (for example, a self‑hosted gallery), upload it to a public URL or a CDN and try again',
                  'Confirm the URL is correct and points directly to an image file (e.g., .jpg, .png)',
                ],
              },
            };
          }

          // Convert to base64
          encoded_image = btoa(String.fromCharCode(...new Uint8Array(image_bytes)));

          // Infer name from URL if not provided
          if (!inferred_name) {
            try {
              const path_no_query = context.image_url.split('?')[0];
              const filename_from_url = path_no_query.split('/').pop();
              inferred_name = filename_from_url || 'upload.jpg';
            } catch {
              inferred_name = 'upload.jpg';
            }
          }
        } catch (download_error) {
          return {
            success: false,
            error: {
              message: 'We couldn\'t download the image from the link provided',
              reason: 'The server returned an error while trying to fetch the image',
              image_url: context.image_url,
              details: download_error instanceof Error ? download_error.message : 'Unknown download error',
              suggestions: [
                'Make sure the link is publicly reachable (no login, VPN, or IP restrictions)',
                'If the image is hosted on a private app or server, move it to a public URL or a CDN and try again',
                'Verify the URL is correct and serves the actual image file',
              ],
            },
          };
        }
      }

      // Final name resolution
      const final_name = context.name || inferred_name || 'upload.png';

      // Prepare the API endpoint for uploading images
      const endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${account_id}/adimages`;

      const formData = new FormData();
      formData.append('access_token', access_token);
      formData.append('bytes', encoded_image);
      formData.append('name', final_name);

      console.log(`Uploading image to Facebook Ad Account ${account_id}`);
      
      const response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (data.error) {
        return {
          success: false,
          error: {
            message: 'Failed to upload image',
            details: data.error.message || data.error.error_user_msg || 'Unknown Meta API error',
          },
          account_id,
          name: final_name,
        };
      }

      // Normalize/structure the response for callers (e.g., to easily grab image_hash)
      // Typical Graph API response shape:
      // { "images": { "<hash>": { "hash": "<hash>", "url": "...", "width": ..., "height": ..., "name": "...", "status": 1 } } }
      if (typeof data === 'object' && data.images && typeof data.images === 'object' && Object.keys(data.images).length > 0) {
        const images_dict = data.images;
        const images_list = [];
        
        for (const [hash_key, info] of Object.entries(images_dict)) {
          const imageInfo = info as any;
          // Some responses may omit the nested hash, so ensure it's present
          const normalized = {
            hash: imageInfo.hash || hash_key,
            url: imageInfo.url,
            width: imageInfo.width,
            height: imageInfo.height,
            name: imageInfo.name,
          };
          // Drop null/undefined values
          const cleanNormalized = Object.fromEntries(
            Object.entries(normalized).filter(([, v]) => v !== null && v !== undefined)
          );
          images_list.push(cleanNormalized);
        }

        // Sort deterministically by hash
        images_list.sort((a, b) => (a.hash || '').localeCompare(b.hash || ''));
        const primary_hash = images_list[0]?.hash;

        return {
          success: true,
          account_id,
          name: final_name,
          image_hash: primary_hash,
          images_count: images_list.length,
          images: images_list,
        };
      }

      // Fallback: return a wrapped raw response to avoid breaking callers
      return {
        success: true,
        account_id,
        name: final_name,
        raw_response: data,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: 'Failed to upload image',
          details: error instanceof Error ? error.message : 'Unknown error occurred',
        },
      };
    }
  },
});

/**
 * Get and visualize a Meta ad image
 */
export const getAdImage = createTool({
  id: 'get-ad-image',
  description: 'Get, download, and return Meta ad image information and URLs for visualization',
  inputSchema: z.object({
    session_id: z.string().describe('Session ID to retrieve stored credentials'),
    ad_id: z.string().describe('Meta Ads ad ID'),
    access_token: z.string().optional().describe('Meta API access token (optional if stored in session)'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    ad_id: z.string().optional(),
    image_url: z.string().optional(),
    image_hash: z.string().optional(),
    image_info: z.object({
      width: z.number().optional(),
      height: z.number().optional(),
      url: z.string().optional(),
      hash: z.string().optional(),
    }).optional(),
    creative_info: z.record(z.any()).optional(),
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
            message: 'No ad ID provided',
            details: 'Please specify an ad_id parameter',
          },
        };
      }

      console.log(`Attempting to get creative image for ad ${context.ad_id}`);

      // First, get creative and account IDs
      const ad_endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.ad_id}`;
      const ad_params = new URLSearchParams({
        access_token,
        fields: 'creative{id},account_id',
      });

      const ad_response = await fetch(`${ad_endpoint}?${ad_params.toString()}`);
      const ad_data = await ad_response.json();

      if (ad_data.error) {
        return {
          success: false,
          error: {
            message: 'Could not get ad data',
            details: ad_data.error.message || 'Failed to retrieve ad information',
          },
        };
      }

      // Extract account_id
      const account_id = ad_data.account_id;
      if (!account_id) {
        return {
          success: false,
          error: {
            message: 'No account ID found',
            details: 'Could not determine account ID from ad data',
          },
        };
      }

      // Extract creative ID
      if (!ad_data.creative) {
        return {
          success: false,
          error: {
            message: 'No creative found for this ad',
            details: 'The ad does not have an associated creative',
          },
        };
      }

      const creative_data = ad_data.creative;
      const creative_id = creative_data.id;
      if (!creative_id) {
        return {
          success: false,
          error: {
            message: 'No creative ID found',
            details: 'Could not extract creative ID from ad data',
          },
        };
      }

      // Get creative details to find image hash
      const creative_endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${creative_id}`;
      const creative_params = new URLSearchParams({
        access_token,
        fields: 'id,name,image_hash,asset_feed_spec,object_story_spec',
      });

      const creative_response = await fetch(`${creative_endpoint}?${creative_params.toString()}`);
      const creative_details = await creative_response.json();

      // Identify image hashes to use from creative
      const image_hashes: string[] = [];

      // Check for direct image_hash on creative
      if (creative_details.image_hash) {
        image_hashes.push(creative_details.image_hash);
      }

      // Check asset_feed_spec for image hashes - common in Advantage+ ads
      if (creative_details.asset_feed_spec && creative_details.asset_feed_spec.images) {
        for (const image of creative_details.asset_feed_spec.images) {
          if (image.hash) {
            image_hashes.push(image.hash);
          }
        }
      }

      // Check object_story_spec for image hash
      if (creative_details.object_story_spec && creative_details.object_story_spec.link_data && creative_details.object_story_spec.link_data.image_hash) {
        image_hashes.push(creative_details.object_story_spec.link_data.image_hash);
      }

      if (image_hashes.length === 0) {
        // Try to get image URLs directly from creatives endpoint
        const creatives_endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/${context.ad_id}/adcreatives`;
        const creatives_params = new URLSearchParams({
          access_token,
          fields: 'id,name,image_url,thumbnail_url,object_story_spec',
        });

        const creatives_response = await fetch(`${creatives_endpoint}?${creatives_params.toString()}`);
        const creatives_data = await creatives_response.json();

        if (creatives_data.data && creatives_data.data.length > 0) {
          const creative = creatives_data.data[0];
          
          // Priority order: image_url, object_story_spec.link_data.picture, thumbnail_url
          let image_url = null;
          
          if (creative.image_url) {
            image_url = creative.image_url;
            console.log(`Using image_url: ${image_url}`);
          } else if (creative.object_story_spec && creative.object_story_spec.link_data && creative.object_story_spec.link_data.picture) {
            image_url = creative.object_story_spec.link_data.picture;
            console.log(`Using object_story_spec.link_data.picture: ${image_url}`);
          } else if (creative.thumbnail_url) {
            image_url = creative.thumbnail_url;
            console.log(`Using thumbnail_url (fallback): ${image_url}`);
          }

          if (image_url) {
            return {
              success: true,
              ad_id: context.ad_id,
              image_url,
              creative_info: creative,
            };
          }
        }

        return {
          success: false,
          error: {
            message: 'No image URLs found in creative',
            details: 'Could not find any image hashes or direct image URLs in the creative data',
          },
        };
      }

      console.log(`Found image hashes: ${image_hashes}`);

      // Now fetch image data using adimages endpoint with specific format
      const image_endpoint = `https://graph.facebook.com/${META_CONFIG.API_VERSION}/act_${account_id}/adimages`;

      // Format the hashes parameter exactly as in successful curl test
      const hashes_str = `["${image_hashes[0]}"]`; // Format first hash only, as JSON string array

      const image_params = new URLSearchParams({
        access_token,
        fields: 'hash,url,width,height,name,status',
        hashes: hashes_str,
      });

      console.log(`Requesting image data with params: ${Object.fromEntries(image_params.entries())}`);
      
      const image_response = await fetch(`${image_endpoint}?${image_params.toString()}`);
      const image_data = await image_response.json();

      if (image_data.error) {
        return {
          success: false,
          error: {
            message: 'Failed to get image data',
            details: image_data.error.message || 'Could not retrieve image information from Meta API',
          },
        };
      }

      if (!image_data.data || image_data.data.length === 0) {
        return {
          success: false,
          error: {
            message: 'No image data returned from API',
            details: 'The API returned no image information for the provided hash',
          },
        };
      }

      // Get the first image URL
      const first_image = image_data.data[0];
      const image_url = first_image.url;

      if (!image_url) {
        return {
          success: false,
          error: {
            message: 'No valid image URL found',
            details: 'The image data does not contain a valid URL',
          },
        };
      }

      console.log(`Found image URL: ${image_url}`);

      return {
        success: true,
        ad_id: context.ad_id,
        image_url,
        image_hash: first_image.hash,
        image_info: {
          width: first_image.width,
          height: first_image.height,
          url: first_image.url,
          hash: first_image.hash,
        },
        creative_info: creative_details,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error occurred',
          details: 'Failed to retrieve ad image information',
        },
      };
    }
  },
});

/**
 * Helper function to download image from URL
 */
async function downloadImageFromUrl(url: string): Promise<ArrayBuffer | null> {
  try {
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.startsWith('image/')) {
      throw new Error(`Invalid content type: ${contentType}. Expected an image.`);
    }

    return await response.arrayBuffer();
  } catch (error) {
    console.error('Error downloading image:', error);
    return null;
  }
}
