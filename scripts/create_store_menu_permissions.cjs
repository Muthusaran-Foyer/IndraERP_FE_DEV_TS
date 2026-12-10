/**
 * Script to create/fix Menu Submodules and Form Actions for "Store Reconciliation" & "Stock Adjustment"
 * under the Store Module (ID: 158)
 * 
 * Usage:
 *   node scripts/create_store_menu_permissions.cjs <BEARER_TOKEN> [BASE_URL]
 * 
 * Example:
 *   node scripts/create_store_menu_permissions.cjs "eyJhbGci..." "http://69.197.178.115:8000"
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

const token = process.argv[2] || process.env.AUTH_TOKEN;
const baseUrl = process.argv[3] || process.env.BASE_URL || 'http://127.0.0.1:8000';

if (!token) {
  console.error('Error: Bearer token is required.');
  console.error('Usage: node scripts/create_store_menu_permissions.cjs <BEARER_TOKEN> [BASE_URL]');
  process.exit(1);
}

function makeRequest(method, urlStr, payload = null) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(urlStr);
    const client = parsedUrl.protocol === 'https:' ? https : http;
    const bodyString = payload ? JSON.stringify(payload) : null;

    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
      path: parsedUrl.pathname + parsedUrl.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    };

    if (bodyString) {
      options.headers['Content-Length'] = Buffer.byteLength(bodyString);
    }

    const req = client.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data || '{}');
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(parsed);
          } else {
            reject({ statusCode: res.statusCode, data: parsed });
          }
        } catch (e) {
          reject({ statusCode: res.statusCode, raw: data, error: e });
        }
      });
    });

    req.on('error', (err) => reject(err));
    if (bodyString) req.write(bodyString);
    req.end();
  });
}

function extractId(obj) {
  if (!obj) return null;
  if (typeof obj.id === 'number' || typeof obj.id === 'string') return obj.id;
  if (obj.data) {
    if (typeof obj.data.id === 'number' || typeof obj.data.id === 'string') return obj.data.id;
    if (Array.isArray(obj.data) && obj.data.length > 0) return extractId(obj.data[0]);
  }
  if (obj.result && (typeof obj.result.id === 'number' || typeof obj.result.id === 'string')) return obj.result.id;
  return null;
}

async function searchMenuCode(code) {
  try {
    const res = await makeRequest('GET', `${baseUrl}/api/auth/menus/?search=${encodeURIComponent(code)}`);
    const results = res.data?.results || res.results || [];
    return results.find(m => m.code === code) || null;
  } catch (e) {
    return null;
  }
}

async function run() {
  console.log(`Starting Store Menu Fix & Creation script against: ${baseUrl}`);

  const storeModuleId = 158; // Store Module ID
  console.log(`Target Store Module ID: ${storeModuleId}`);

  // Define Submodules and 5 Actions each under parent storeModuleId (158)
  const menuConfigurations = [
    {
      submodule: {
        name: 'Store Reconciliation',
        code: 'store.storereconciliation',
        parent: storeModuleId,
        menu_type: 'submodule',
        description: 'this is Store submenu',
        is_active: true
      },
      actions: [
        { name: 'StoreReconciliation.View', code: 'store.storereconciliation.view', menu_type: 'form', description: 'this is store reconciliation permissions', is_active: true },
        { name: 'StoreReconciliation.Create', code: 'store.storereconciliation.create', menu_type: 'form', description: 'this is store reconciliation permissions', is_active: true },
        { name: 'StoreReconciliation.Edit', code: 'store.storereconciliation.edit', menu_type: 'form', description: 'this is store reconciliation permissions', is_active: true },
        { name: 'StoreReconciliation.Approve', code: 'store.storereconciliation.approve', menu_type: 'form', description: 'this is store reconciliation permissions', is_active: true },
        { name: 'StoreReconciliation.Delete', code: 'store.storereconciliation.delete', menu_type: 'form', description: 'this is store reconciliation permissions', is_active: true }
      ]
    },
    {
      submodule: {
        name: 'Stock Adjustment',
        code: 'store.stockadjustment',
        parent: storeModuleId,
        menu_type: 'submodule',
        description: 'this is Store submenu',
        is_active: true
      },
      actions: [
        { name: 'StockAdjustment.View', code: 'store.stockadjustment.view', menu_type: 'form', description: 'this is stock adjustment permissions', is_active: true },
        { name: 'StockAdjustment.Create', code: 'store.stockadjustment.create', menu_type: 'form', description: 'this is stock adjustment permissions', is_active: true },
        { name: 'StockAdjustment.Edit', code: 'store.stockadjustment.edit', menu_type: 'form', description: 'this is stock adjustment permissions', is_active: true },
        { name: 'StockAdjustment.Approve', code: 'store.stockadjustment.approve', menu_type: 'form', description: 'this is stock adjustment permissions', is_active: true },
        { name: 'StockAdjustment.Delete', code: 'store.stockadjustment.delete', menu_type: 'form', description: 'store adjustment permissions', is_active: true }
      ]
    }
  ];

  for (const config of menuConfigurations) {
    console.log(`\n----------------------------------------`);
    console.log(`Processing Submodule: "${config.submodule.name}" (code: "${config.submodule.code}", parent: ${config.submodule.parent})`);

    let submoduleId = null;

    // Search for existing submodule
    const existing = await searchMenuCode(config.submodule.code);

    if (existing) {
      submoduleId = existing.id;
      console.log(`[FOUND] Submodule "${config.submodule.code}" exists with ID: ${submoduleId}, current parent: ${existing.parent}`);

      // Ensure parent is set to 158
      if (existing.parent !== storeModuleId) {
        console.log(`[UPDATING PARENT] Updating parent for "${config.submodule.name}" (ID: ${submoduleId}) to Store Module (${storeModuleId})...`);
        const updatePayload = {
          id: submoduleId,
          name: config.submodule.name,
          code: config.submodule.code,
          parent: storeModuleId,
          menu_type: 'submodule',
          description: config.submodule.description,
          is_active: true
        };
        try {
          await makeRequest('PUT', `${baseUrl}/api/auth/menus/${submoduleId}/`, updatePayload);
          console.log(`[SUCCESS] Parent updated to ${storeModuleId} for "${config.submodule.name}"`);
        } catch (e) {
          console.error(`[ERROR] Failed to update parent:`, JSON.stringify(e));
        }
      } else {
        console.log(`[OK] Submodule parent is already correctly set to Store module (ID: ${storeModuleId})`);
      }
    } else {
      console.log(`Creating submodule "${config.submodule.name}" with parent ${storeModuleId}...`);
      try {
        const subRes = await makeRequest('POST', `${baseUrl}/api/auth/menus/`, config.submodule);
        submoduleId = extractId(subRes);
        console.log(`[SUCCESS] Submodule "${config.submodule.name}" created with ID: ${submoduleId}`);
      } catch (e) {
        console.error(`[ERROR] Failed to create submodule ${config.submodule.name}:`, JSON.stringify(e));
      }
    }

    if (submoduleId) {
      for (const actionPayload of config.actions) {
        actionPayload.parent = submoduleId;
        const existingAction = await searchMenuCode(actionPayload.code);
        if (existingAction) {
          console.log(`   [OK] Form Action "${actionPayload.code}" exists under parent ${existingAction.parent} (ID: ${existingAction.id}).`);
        } else {
          try {
            const actRes = await makeRequest('POST', `${baseUrl}/api/auth/menus/`, actionPayload);
            const actionId = extractId(actRes);
            console.log(`   [SUCCESS] Form Action created: ${actionPayload.name} (${actionPayload.code}) [ID: ${actionId}]`);
          } catch (e) {
            console.error(`   [ERROR] Failed to create action ${actionPayload.name}:`, JSON.stringify(e));
          }
        }
      }
    }
  }

  console.log('\nMenu fix and creation script execution completed.');
}

run();
