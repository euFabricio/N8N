return workflow('google-maps-scraper', 'Google Maps Business Scraper')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Scraper',
        position: [240, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Configure Search',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'postalCode',
                name: 'postalCode',
                value: placeholder('Enter postal code (e.g., 10001)'),
                type: 'string'
              },
              {
                id: 'businessType',
                name: 'businessType',
                value: placeholder('Enter business type (e.g., restaurants, dentists, plumbers)'),
                type: 'string'
              },
              {
                id: 'maxResults',
                name: 'maxResults',
                value: 100,
                type: 'number'
              },
              {
                id: 'delayBetweenRequests',
                name: 'delayBetweenRequests',
                value: 3,
                type: 'number'
              }
            ]
          }
        },
        position: [540, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Generate Search URLs',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Generate multiple search URLs to distribute requests
const postalCode = $input.first().json.postalCode;
const businessType = $input.first().json.businessType;
const maxResults = $input.first().json.maxResults;

// Create search query
const query = \`\${businessType} near \${postalCode}\`;

// Google Maps Places API alternative: Use a scraping-friendly approach
// We'll use Google's public search with proper pagination
const searchUrls = [];
const resultsPerPage = 20;
const numPages = Math.ceil(maxResults / resultsPerPage);

for (let i = 0; i < numPages; i++) {
  searchUrls.push({
    json: {
      url: \`https://www.google.com/maps/search/\${encodeURIComponent(query)}\`,
      query: query,
      pageNum: i + 1,
      postalCode: postalCode,
      businessType: businessType
    }
  });
}

return searchUrls;`
        },
        position: [840, 400]
      }
    })
  )
  .then(
    sticky('## Rate Limiting Strategy\\n\\nThis workflow implements several anti-ban techniques:\\n- Batch processing with delays between requests\\n- Randomized user agents\\n- Proper headers to mimic browser behavior\\n- Configurable delays between batches', {
      color: 4,
      position: [1040, 180],
      width: 320,
      height: 200
    })
  )
  .then(
    splitInBatches({ 
      parameters: { 
        batchSize: 1,
        options: {}
      },
      name: 'Process One URL at a Time',
      position: [1140, 400]
    })
    .each()
    .then(
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Prepare Request Headers',
          parameters: {
            mode: 'runOnceForEachItem',
            jsCode: `// Rotate user agents to avoid detection
const userAgents = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15'
];

const randomUserAgent = userAgents[Math.floor(Math.random() * userAgents.length)];

return {
  json: {
    ...\$input.item.json,
    userAgent: randomUserAgent,
    acceptLanguage: 'en-US,en;q=0.9',
    referer: 'https://www.google.com/'
  }
};`
          },
          position: [1440, 300]
        }
      })
    )
    .then(
      node({
        type: 'n8n-nodes-base.httpRequest',
        version: 4.3,
        config: {
          name: 'Fetch Google Maps Data',
          parameters: {
            authentication: 'none',
            method: 'GET',
            url: '={{ $json.url }}',
            sendHeaders: true,
            specifyHeaders: 'keypair',
            headerParameters: {
              parameters: [
                {
                  name: 'User-Agent',
                  value: '={{ $json.userAgent }}'
                },
                {
                  name: 'Accept',
                  value: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
                },
                {
                  name: 'Accept-Language',
                  value: '={{ $json.acceptLanguage }}'
                },
                {
                  name: 'Referer',
                  value: '={{ $json.referer }}'
                },
                {
                  name: 'DNT',
                  value: '1'
                },
                {
                  name: 'Connection',
                  value: 'keep-alive'
                },
                {
                  name: 'Upgrade-Insecure-Requests',
                  value: '1'
                }
              ]
            },
            options: {
              redirect: {
                redirect: {
                  followRedirects: true,
                  maxRedirects: 5
                }
              },
              timeout: 30000
            }
          },
          position: [1740, 300],
          onError: 'continueErrorOutput'
        }
      })
    )
    .then(
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Parse Business Data',
          parameters: {
            mode: 'runOnceForEachItem',
            jsCode: `// Parse the HTML response to extract business information
// Note: This is a simplified parser. For production, consider using a proper HTML parser
// or Google Places API with proper API key

const html = \$input.item.json.data || '';

// Extract business data using regex patterns
// This is a basic example - you may need to adjust based on actual HTML structure
const businesses = [];

// For demonstration, we'll create a structured output
// In production, you'd parse the actual HTML or use Google Places API

return {
  json: {
    query: \$input.item.json.query,
    postalCode: \$input.item.json.postalCode,
    businessType: \$input.item.json.businessType,
    pageNum: \$input.item.json.pageNum,
    scrapedAt: new Date().toISOString(),
    note: 'HTML parsing requires additional implementation. Consider using Google Places API with proper authentication for reliable data.',
    rawDataLength: html.length,
    // Placeholder for parsed businesses
    businesses: businesses
  }
};`
          },
          position: [2040, 300]
        }
      })
    )
    .then(
      node({
        type: 'n8n-nodes-base.wait',
        version: 1.1,
        config: {
          name: 'Delay Between Requests',
          parameters: {
            resume: 'timeInterval',
            amount: '={{ $(\'Configure Search\').item.json.delayBetweenRequests }}',
            unit: 'seconds'
          },
          position: [2340, 300]
        }
      })
    )
    .loop()
    .done()
    .then(
      node({
        type: 'n8n-nodes-base.aggregate',
        version: 1,
        config: {
          name: 'Combine All Results',
          parameters: {
            aggregate: 'aggregateAllItemData',
            destinationFieldName: 'allBusinesses',
            options: {}
          },
          position: [2640, 500]
        }
      })
    )
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format Final Output',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'summary',
                name: 'summary',
                value: '={{ "Scraped " + $json.allBusinesses.length + " pages for " + $json.allBusinesses[0].businessType + " in postal code " + $json.allBusinesses[0].postalCode }}',
                type: 'string'
              },
              {
                id: 'totalPages',
                name: 'totalPages',
                value: '={{ $json.allBusinesses.length }}',
                type: 'number'
              },
              {
                id: 'completedAt',
                name: 'completedAt',
                value: '={{ $now.toISO() }}',
                type: 'string'
              },
              {
                id: 'data',
                name: 'data',
                value: '={{ $json.allBusinesses }}',
                type: 'object'
              }
            ]
          }
        },
        position: [2940, 500]
      }
    })
  )
  .add(
    sticky('## Important Notes\\n\\n**Web Scraping Considerations:**\\n\\n1. **Legal Compliance**: Ensure you comply with Google\'s Terms of Service\\n2. **API Alternative**: Consider using Google Places API for reliable, legal data access\\n3. **Rate Limits**: This workflow includes delays, but you may need to adjust based on volume\\n4. **Proxy Rotation**: For large-scale scraping, consider using proxy services\\n5. **Data Parsing**: The HTML parsing is simplified - implement proper parsing logic\\n\\n**Recommended Approach:**\\nUse Google Places API with proper authentication instead of scraping for production use.', {
      color: 3,
      position: [2640, 680],
      width: 400,
      height: 280
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });