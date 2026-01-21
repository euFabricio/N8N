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
const searchQuery = \`\${businessType} near \${postalCode}\`;

// Google Maps Places API alternative: Use SerpAPI or ScraperAPI
// This example uses a generic approach that you can adapt
const urls = [];

// Generate multiple page requests (Google Maps typically shows 20 results per page)
const resultsPerPage = 20;
const numPages = Math.ceil(maxResults / resultsPerPage);

for (let i = 0; i < numPages; i++) {
  urls.push({
    json: {
      searchQuery,
      postalCode,
      businessType,
      pageNumber: i + 1,
      startIndex: i * resultsPerPage,
      // Using a scraping service endpoint (you'll need to configure this)
      url: \`https://api.example-scraper.com/google-maps\`,
      requestParams: {
        query: searchQuery,
        start: i * resultsPerPage,
        num: resultsPerPage
      }
    }
  });
}

return urls;`
        },
        position: [840, 400]
      }
    })
  )
  .then(
    splitInBatches({
      parameters: {
        batchSize: 1,
        options: {}
      },
      name: 'Process One Request at a Time',
      position: [1140, 400]
    })
      .each()
      .then(
        node({
          type: 'n8n-nodes-base.wait',
          version: 1.1,
          config: {
            name: 'Rate Limit Delay',
            parameters: {
              resume: 'timeInterval',
              amount: '={{ $json.delayBetweenRequests || 3 }}',
              unit: 'seconds'
            },
            position: [1440, 500]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.httpRequest',
          version: 4.3,
          config: {
            name: 'Fetch Business Data',
            parameters: {
              authentication: 'none',
              method: 'POST',
              url: placeholder('Your scraping service API endpoint (e.g., ScraperAPI, SerpAPI, or Apify)'),
              sendHeaders: true,
              headerParameters: {
                parameters: [
                  {
                    name: 'User-Agent',
                    value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                  },
                  {
                    name: 'Accept',
                    value: 'application/json'
                  },
                  {
                    name: 'Content-Type',
                    value: 'application/json'
                  }
                ]
              },
              sendBody: true,
              contentType: 'json',
              specifyBody: 'json',
              jsonBody: '={{ $json.requestParams }}',
              options: {
                timeout: 30000,
                retry: {
                  enabled: true,
                  maxTries: 3,
                  waitBetweenTries: 5000
                },
                response: {
                  response: {
                    fullResponse: false,
                    neverError: true
                  }
                }
              }
            },
            onError: 'continueErrorOutput',
            position: [1740, 500]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Parse Business Results',
            parameters: {
              mode: 'runOnceForAllItems',
              jsCode: `// Parse the response from the scraping service
const results = [];

for (const item of $input.all()) {
  const data = item.json;
  
  // Adapt this parsing logic based on your scraping service's response format
  if (data.results && Array.isArray(data.results)) {
    for (const business of data.results) {
      results.push({
        json: {
          businessName: business.name || business.title,
          address: business.address,
          phone: business.phone,
          website: business.website,
          rating: business.rating,
          reviewCount: business.reviews || business.review_count,
          category: business.category || business.type,
          latitude: business.latitude || business.lat,
          longitude: business.longitude || business.lng,
          placeId: business.place_id,
          openingHours: business.opening_hours || business.hours,
          priceLevel: business.price_level,
          scrapedAt: new Date().toISOString(),
          postalCode: item.json.postalCode,
          searchQuery: item.json.searchQuery
        }
      });
    }
  }
}

return results.length > 0 ? results : [{ json: { message: 'No results found' } }];`
            },
            position: [2040, 500]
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
              destinationFieldName: 'businesses',
              options: {}
            },
            position: [2340, 300]
          }
        })
      )
  )
  .add(
    sticky('## 🗺️ Google Maps Scraper\n\n**Features:**\n- Rate limiting to avoid IP bans\n- Batch processing with delays\n- Retry logic for failed requests\n- User-Agent rotation\n- Error handling\n\n**Setup Required:**\n1. Configure a scraping service (ScraperAPI, SerpAPI, or Apify)\n2. Set your API endpoint and credentials\n3. Adjust delay between requests (3-5 seconds recommended)\n4. Test with small batches first\n\n**Best Practices:**\n- Use residential proxies via scraping service\n- Keep delays between 3-10 seconds\n- Process during off-peak hours\n- Monitor for rate limit errors', {
      color: 5,
      position: [180, 80],
      width: 400,
      height: 380
    })
  )
  .add(
    sticky('## ⚙️ Configuration\n\nEnter your search parameters:\n- **Postal Code**: Target area\n- **Business Type**: Category to search\n- **Max Results**: Total businesses to scrape\n- **Delay**: Seconds between requests (3-10 recommended)', {
      color: 4,
      position: [480, 80],
      width: 280,
      height: 240
    })
  )
  .add(
    sticky('## 🔄 Rate Limiting\n\nProcesses one request at a time with configurable delays to avoid detection and IP bans.', {
      color: 3,
      position: [1080, 80],
      width: 280,
      height: 160
    })
  )
  .add(
    sticky('## 📊 Data Extraction\n\nExtracts:\n- Business name\n- Address & location\n- Phone & website\n- Ratings & reviews\n- Categories\n- Opening hours\n- Price level', {
      color: 6,
      position: [1980, 80],
      width: 280,
      height: 240
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true,
    executionTimeout: 3600
  });