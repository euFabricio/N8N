return workflow('lead-scraper-workflow', 'Lead Scraper to Google Sheets & Email')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Lead Scraping',
        position: [240, 400]
      }
    })
  )
  .then(
    sticky('## 🎯 Lead Scraping Workflow\n\nThis workflow scrapes business leads (e.g., dental clinics), extracts decision maker info, saves to Google Sheets, and sends personalized emails.\n\n**Data Collected:**\n- First Name, Last Name\n- Title/Designation\n- Company Name\n- Industry\n- Email, Mobile\n- Company Size\n- Social Media Links\n- LinkedIn Profile\n- Website\n- Location/City', {
      color: 5,
      position: [180, 80],
      width: 400,
      height: 320
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Define Search Criteria',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Define your search criteria for lead scraping\n// You can modify this to search for different business types\n\nconst searchCriteria = [\n  {\n    industry: 'Dental Clinic',\n    location: 'New York',\n    keywords: 'dentist dental clinic'\n  },\n  {\n    industry: 'Dental Clinic',\n    location: 'Los Angeles',\n    keywords: 'dentist dental clinic'\n  },\n  {\n    industry: 'Medical Practice',\n    location: 'Chicago',\n    keywords: 'medical clinic doctor'\n  }\n];\n\nreturn searchCriteria.map(criteria => ({ json: criteria }));`
        },
        position: [540, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.httpRequest',
      version: 4.3,
      config: {
        name: 'Scrape Business Data',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: placeholder('Your scraping API endpoint (e.g., ScrapingBee, Apify, Bright Data, or Google Places API)'),
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            query: '={{ $json.keywords }}',
            location: '={{ $json.location }}',
            limit: 10
          },
          options: {
            timeout: 30000
          }
        },
        notes: 'Replace this with your actual scraping service API.\n\nOptions:\n- Google Places API\n- ScrapingBee\n- Apify\n- Bright Data\n- Custom scraper',
        notesInFlow: true,
        position: [840, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Parse & Enrich Lead Data',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// Parse the scraped data and structure it\n// This is a TEMPLATE - customize based on your actual API response\n\nconst allItems = $input.all();\nconst enrichedLeads = [];\n\nfor (const item of allItems) {\n  // Example: Parse response from scraping API\n  // Adjust this based on your actual API response structure\n  const businesses = item.json.results || item.json.data || [];\n  \n  for (const business of businesses) {\n    // Extract and structure the lead data\n    const lead = {\n      // Company Information\n      companyName: business.name || business.business_name || '',\n      industry: business.category || business.industry || 'Dental Clinic',\n      companySize: business.employee_count || business.size || 'Unknown',\n      website: business.website || business.url || '',\n      \n      // Location\n      address: business.address || '',\n      city: business.city || business.location?.city || '',\n      state: business.state || business.location?.state || '',\n      zipCode: business.zip || business.postal_code || '',\n      country: business.country || 'USA',\n      \n      // Contact Information (Decision Maker)\n      firstName: business.owner_first_name || business.contact?.first_name || 'Unknown',\n      lastName: business.owner_last_name || business.contact?.last_name || '',\n      title: business.owner_title || business.contact?.title || 'Owner',\n      email: business.email || business.contact?.email || '',\n      phone: business.phone || business.contact?.phone || '',\n      mobile: business.mobile || business.contact?.mobile || '',\n      \n      // Social Media & Online Presence\n      linkedIn: business.linkedin || business.social?.linkedin || '',\n      facebook: business.facebook || business.social?.facebook || '',\n      twitter: business.twitter || business.social?.twitter || '',\n      instagram: business.instagram || business.social?.instagram || '',\n      \n      // Additional Data\n      rating: business.rating || 0,\n      reviewCount: business.review_count || 0,\n      description: business.description || '',\n      \n      // Metadata\n      scrapedDate: new Date().toISOString(),\n      source: 'Web Scraping',\n      status: 'New Lead'\n    };\n    \n    enrichedLeads.push(lead);\n  }\n}\n\n// Return structured leads\nreturn enrichedLeads.map(lead => ({ json: lead }));`
        },
        notes: 'Customize this code based on your scraping API response structure',
        notesInFlow: true,
        position: [1140, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Find Decision Maker LinkedIn',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `// If LinkedIn URL is missing, construct a search URL\n// You can integrate with LinkedIn API or scraping service here\n\nconst lead = $json;\n\nif (!lead.linkedIn && lead.firstName && lead.lastName && lead.companyName) {\n  // Construct LinkedIn search URL\n  const searchQuery = \`\${lead.firstName} \${lead.lastName} \${lead.companyName}\`;\n  lead.linkedInSearchUrl = \`https://www.linkedin.com/search/results/people/?keywords=\${encodeURIComponent(searchQuery)}\`;\n  \n  // You can add API call here to LinkedIn scraping service\n  // Example: PhantomBuster, Apify LinkedIn scrapers, etc.\n}\n\nreturn { json: lead };`
        },
        position: [1440, 400]
      }
    })
  )
  .then(
    ifBranch([
      // TRUE: Lead has email - save to Google Sheets
      node({
        type: 'n8n-nodes-base.googleSheets',
        version: 4.7,
        config: {
          name: 'Save to Google Sheets',
          parameters: {
            resource: 'sheet',
            operation: 'append',
            documentId: { __rl: true, mode: 'list', value: placeholder('Select your Google Sheet') },
            sheetName: { __rl: true, mode: 'list', value: 'Leads' },
            options: {
              columns: {
                mappingMode: 'autoMapInputData',
                value: {},
                matchingColumns: [],
                schema: [
                  { id: 'firstName', displayName: 'First Name', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'lastName', displayName: 'Last Name', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'title', displayName: 'Title', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'companyName', displayName: 'Company', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'industry', displayName: 'Industry', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'email', displayName: 'Email', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'phone', displayName: 'Phone', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'mobile', displayName: 'Mobile', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'companySize', displayName: 'Company Size', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'website', displayName: 'Website', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'linkedIn', displayName: 'LinkedIn', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'facebook', displayName: 'Facebook', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'twitter', displayName: 'Twitter', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'city', displayName: 'City', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'state', displayName: 'State', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'address', displayName: 'Address', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'status', displayName: 'Status', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false },
                  { id: 'scrapedDate', displayName: 'Scraped Date', required: false, defaultMatch: false, display: true, type: 'string', readOnly: false, removed: false }
                ]
              }
            }
          },
          credentials: {
            googleSheetsOAuth2Api: newCredential('Google Sheets Account')
          },
          position: [2040, 300]
        }
      }),
      // FALSE: No email - skip to end
      node({
        type: 'n8n-nodes-base.set',
        version: 3.4,
        config: {
          name: 'Mark as No Email',
          parameters: {
            mode: 'manual',
            assignments: {
              assignments: [
                { id: 'status', name: 'status', value: 'No Email Found', type: 'string' }
              ]
            }
          },
          position: [2040, 500]
        }
      })
    ], {
      name: 'Has Email?',
      parameters: {
        conditions: {
          options: {
            caseSensitive: true,
            leftValue: '',
            typeValidation: 'strict'
          },
          conditions: [
            {
              leftValue: '={{ $json.email }}',
              rightValue: '',
              operator: { type: 'string', operation: 'notEquals' }
            }
          ]
        }
      },
      position: [1740, 400]
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Generate Personalized Email',
        parameters: {
          mode: 'runOnceForEachItem',
          jsCode: `// Generate personalized email content for each lead\nconst lead = $json;\n\n// Personalization variables\nconst firstName = lead.firstName || 'there';\nconst companyName = lead.companyName || 'your practice';\nconst industry = lead.industry || 'your industry';\nconst city = lead.city || 'your area';\n\n// Email subject\nconst subject = \`Helping \${companyName} Grow in \${city}\`;\n\n// Email body (HTML)\nconst emailBody = \`\n<html>\n<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">\n  <p>Hi \${firstName},</p>\n  \n  <p>I came across <strong>\${companyName}</strong> while researching leading \${industry} businesses in \${city}, and I was impressed by your work.</p>\n  \n  <p>I specialize in helping businesses like yours:</p>\n  <ul>\n    <li>Increase online visibility and attract more customers</li>\n    <li>Streamline operations with automation</li>\n    <li>Improve customer engagement and retention</li>\n  </ul>\n  \n  <p>Would you be open to a quick 15-minute call to discuss how we could help \${companyName} achieve its goals?</p>\n  \n  <p>Best regards,<br>\n  <strong>Your Name</strong><br>\n  Your Company<br>\n  <a href="mailto:your.email@company.com">your.email@company.com</a><br>\n  Phone: (555) 123-4567</p>\n  \n  <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;">\n  <p style="font-size: 12px; color: #888;">\n    If you'd prefer not to receive emails like this, please <a href="#">unsubscribe here</a>.\n  </p>\n</body>\n</html>\n\`;\n\nreturn {\n  json: {\n    ...lead,\n    emailSubject: subject,\n    emailBody: emailBody,\n    emailTo: lead.email\n  }\n};`
        },
        notes: 'Customize the email template to match your offering',
        notesInFlow: true,
        position: [2340, 300]
      }
    })
  )
  .then(
    splitInBatches({ 
      parameters: { 
        batchSize: 5,
        options: {
          reset: false
        }
      },
      name: 'Send Emails in Batches',
      position: [2640, 300]
    })
      .each()
      .then(
        node({
          type: 'n8n-nodes-base.gmail',
          version: 2.2,
          config: {
            name: 'Send Personalized Email',
            parameters: {
              resource: 'message',
              operation: 'send',
              sendTo: '={{ $json.emailTo }}',
              subject: '={{ $json.emailSubject }}',
              emailType: 'html',
              message: '={{ $json.emailBody }}',
              options: {
                ccList: '',
                bccList: '',
                attachments: ''
              }
            },
            credentials: {
              gmailOAuth2: newCredential('Gmail Account')
            },
            position: [2940, 400]
          }
        })
      )
      .then(
        node({
          type: 'n8n-nodes-base.code',
          version: 2,
          config: {
            name: 'Wait Between Batches',
            parameters: {
              mode: 'runOnceForAllItems',
              jsCode: `// Wait 30 seconds between batches to avoid rate limits\nawait new Promise(resolve => setTimeout(resolve, 30000));\n\nreturn $input.all();`
            },
            notes: 'Prevents hitting email sending rate limits',
            position: [3240, 400]
          }
        })
      )
      .loop()
      .done()
      .then(
        node({
          type: 'n8n-nodes-base.set',
          version: 3.4,
          config: {
            name: 'Summary Report',
            parameters: {
              mode: 'manual',
              assignments: {
                assignments: [
                  { id: 'totalLeads', name: 'totalLeads', value: '={{ $input.all().length }}', type: 'number' },
                  { id: 'emailsSent', name: 'emailsSent', value: '={{ $input.all().filter(item => item.json.emailTo).length }}', type: 'number' },
                  { id: 'completedAt', name: 'completedAt', value: '={{ $now.toISO() }}', type: 'string' },
                  { id: 'status', name: 'status', value: 'Campaign Completed', type: 'string' }
                ]
              }
            },
            position: [2940, 200]
          }
        })
      )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });