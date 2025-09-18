import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

/**
 * Meta OAuth URL Generator
 * Helps users generate OAuth URLs to get access tokens
 */

const META_CONFIG = {
  APP_ID: process.env.META_APP_ID || '',
  API_VERSION: process.env.META_API_VERSION || 'v23.0',
};

export const generateMetaOAuthUrl = createTool({
  id: 'generate-meta-oauth-url',
  description: 'Generate Meta OAuth URL for getting access tokens',
  inputSchema: z.object({
    redirect_uri: z.string().describe('Your app\'s redirect URI'),
    scopes: z.string().default('ads_management,ads_read,business_management').describe('Comma-separated list of permissions'),
    state: z.string().optional().describe('Optional state parameter for security'),
  }),
  outputSchema: z.object({
    oauth_url: z.string(),
    app_id: z.string(),
    instructions: z.string(),
    success: z.boolean(),
  }),
  execute: async ({ context }) => {
    try {
      if (!META_CONFIG.APP_ID) {
        return {
          success: false,
          oauth_url: '',
          app_id: '',
          instructions: 'META_APP_ID environment variable is not set',
        };
      }

      const baseUrl = 'https://www.facebook.com/dialog/oauth';
      const params = new URLSearchParams({
        client_id: META_CONFIG.APP_ID,
        redirect_uri: context.redirect_uri,
        scope: context.scopes,
        response_type: 'code',
        ...(context.state && { state: context.state }),
      });

      const oauthUrl = `${baseUrl}?${params.toString()}`;

      return {
        success: true,
        oauth_url: oauthUrl,
        app_id: META_CONFIG.APP_ID,
        instructions: `
1. Visit the OAuth URL to authorize your app
2. After authorization, you'll get a 'code' parameter in your redirect URI
3. Exchange this code for an access token using the Meta Graph API
4. Use the access token with the Meta Ads tools

Example token exchange:
POST https://graph.facebook.com/${META_CONFIG.API_VERSION}/oauth/access_token
  client_id=${META_CONFIG.APP_ID}
  client_secret=[YOUR_APP_SECRET]
  redirect_uri=${context.redirect_uri}
  code=[CODE_FROM_REDIRECT]
        `.trim(),
      };
    } catch (error) {
      return {
        success: false,
        oauth_url: '',
        app_id: META_CONFIG.APP_ID,
        instructions: error instanceof Error ? error.message : 'Failed to generate OAuth URL',
      };
    }
  },
});

export const validateMetaConfig = createTool({
  id: 'validate-meta-config',
  description: 'Validate Meta API configuration from environment variables',
  inputSchema: z.object({}),
  outputSchema: z.object({
    valid: z.boolean(),
    missing_vars: z.array(z.string()),
    current_config: z.object({
      app_id: z.string(),
      api_version: z.string(),
      has_app_secret: z.boolean(),
    }),
    message: z.string(),
  }),
  execute: async () => {
    const missing = [];
    
    if (!process.env.META_APP_ID) missing.push('META_APP_ID');
    if (!process.env.META_APP_SECRET) missing.push('META_APP_SECRET');
    if (!process.env.META_API_VERSION) missing.push('META_API_VERSION');
    
    const valid = missing.length === 0;
    
    return {
      valid,
      missing_vars: missing,
      current_config: {
        app_id: process.env.META_APP_ID || 'NOT_SET',
        api_version: process.env.META_API_VERSION || 'NOT_SET',
        has_app_secret: !!process.env.META_APP_SECRET,
      },
      message: valid 
        ? 'Meta API configuration is complete ✅'
        : `Missing environment variables: ${missing.join(', ')} ❌`,
    };
  },
});
