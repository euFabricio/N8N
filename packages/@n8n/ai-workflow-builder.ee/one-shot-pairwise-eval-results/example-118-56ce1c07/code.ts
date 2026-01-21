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
    sticky('## Lead Scraping Workflow\n\nThis workflow scrapes business leads (e.g., dental clinics), saves them to Google Sheets, and sends outreach emails.\n\n**Steps:**\n1. Define search criteria\n2. Scrape lead data from your source\n3. Extract & format lead information\n4. Save to Google Sheets\n5. Send personalized emails', {
      color: 5,
      position: [200, 100],
      width: 400,
      height: 280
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
          jsCode: `// Define your search parameters for lead scraping
// You can modify these based on your target audience

const searchCriteria = [
  {
    industry: 'Dental Clinic',
    location: 'New York, NY',
    keywords: 'dentist, dental care, orthodontist'
  },
  {
    industry: 'Dental Clinic',
    location: 'Los Angeles, CA',
    keywords: 'dentist, dental care, orthodontist'
  },
  {
    industry: 'Medical Practice',
    location: 'Chicago, IL',
    keywords: 'doctor, medical clinic, healthcare'
  }
];

return searchCriteria.map(criteria => ({ json: criteria }));`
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
        name: 'Scrape Leads (API)',
        parameters: {
          authentication: 'none',
          method: 'POST',
          url: placeholder('Your scraping API endpoint (e.g., ScrapingBee, Apify, Bright Data, or custom API)'),
          sendBody: true,
          contentType: 'json',
          specifyBody: 'json',
          jsonBody: {
            query: '={{ $json.keywords }}',
            location: '={{ $json.location }}',
            industry: '={{ $json.industry }}',
            fields: ['name', 'address', 'phone', 'website', 'email', 'social_media']
          },
          options: {
            timeout: 30000
          }
        },
        notes: 'Replace with your actual scraping service API.\n\nOptions:\n- Google Maps API\n- ScrapingBee\n- Apify\n- Bright Data\n- Custom scraper',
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
          mode: 'runOnceForEachItem',
          jsCode: `// Parse the scraped data and structure it according to your requirements
// This example assumes the API returns business data

const rawData = $input.item.json;

// Extract and clean the data
const lead = {
  // Basic Information
  firstName: rawData.contact?.firstName || 'N/A',
  lastName: rawData.contact?.lastName || 'N/A',
  title: rawData.contact?.title || rawData.contact?.position || 'Decision Maker',
  
  // Company Information
  company: rawData.businessName || rawData.name || 'Unknown',
  industry: rawData.category || rawData.industry || $json.industry,
  companySize: rawData.employeeCount || rawData.size || 'Unknown',
  
  // Contact Information
  email: rawData.email || rawData.contact?.email || '',
  mobile: rawData.phone || rawData.contact?.phone || '',
  website: rawData.website || rawData.url || '',
  
  // Location
  address: rawData.address || '',
  city: rawData.city || $json.location.split(',')[0] || '',
  state: rawData.state || '',
  zipCode: rawData.zipCode || rawData.postalCode || '',
  
  // Social Media
  linkedIn: rawData.socialMedia?.linkedin || rawData.linkedin || '',
  facebook: rawData.socialMedia?.facebook || '',
  instagram: rawData.socialMedia?.instagram || '',
  twitter: rawData.socialMedia?.twitter || '',
  
  // Additional Data
  rating: rawData.rating || '',
  reviewCount: rawData.reviewCount || '',
  description: rawData.description || '',
  
  // Metadata
  scrapedDate: new Date().toISOString(),
  source: rawData.source || 'API Scraper',
  status: 'New Lead'
};

return { json: lead };`
        },
        position: [1140, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Format for Google Sheets',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              { id: 'firstName', name: 'First Name', value: '={{ $json.firstName }}', type: 'string' },
              { id: 'lastName', name: 'Last Name', value: '={{ $json.lastName }}', type: 'string' },
              { id: 'title', name: 'Title/Designation', value: '={{ $json.title }}', type: 'string' },
              { id: 'company', name: 'Company', value: '={{ $json.company }}', type: 'string' },
              { id: 'industry', name: 'Industry', value: '={{ $json.industry }}', type: 'string' },
              { id: 'email', name: 'Email', value: '={{ $json.email }}', type: 'string' },
              { id: 'mobile', name: 'Mobile', value: '={{ $json.mobile }}', type: 'string' },
              { id: 'companySize', name: 'Company Size', value: '={{ $json.companySize }}', type: 'string' },
              { id: 'website', name: 'Website', value: '={{ $json.website }}', type: 'string' },
              { id: 'linkedIn', name: 'LinkedIn', value: '={{ $json.linkedIn }}', type: 'string' },
              { id: 'facebook', name: 'Facebook', value: '={{ $json.facebook }}', type: 'string' },
              { id: 'instagram', name: 'Instagram', value: '={{ $json.instagram }}', type: 'string' },
              { id: 'city', name: 'City', value: '={{ $json.city }}', type: 'string' },
              { id: 'address', name: 'Full Address', value: '={{ $json.address }}', type: 'string' },
              { id: 'status', name: 'Status', value: '={{ $json.status }}', type: 'string' },
              { id: 'scrapedDate', name: 'Scraped Date', value: '={{ $json.scrapedDate }}', type: 'string' }
            ]
          }
        },
        position: [1440, 400]
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Save to Google Sheets',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: { __rl: true, mode: 'list', value: placeholder('Select your Google Sheet') },
          sheetName: { __rl: true, mode: 'list', value: placeholder('Select sheet name (e.g., Leads)') },
          options: {
            useAppend: true
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets Account')
        },
        notes: 'Appends each lead as a new row in your Google Sheet',
        position: [1740, 400]
      }
    })
  )
  .then(
    ifBranch([
      // True branch: Has email - send outreach
      node({
        type: 'n8n-nodes-base.code',
        version: 2,
        config: {
          name: 'Prepare Email Content',
          parameters: {
            mode: 'runOnceForEachItem',
            jsCode: `// Create personalized email content
const lead = $input.item.json;

// Personalization variables
const firstName = lead['First Name'] || lead.firstName || 'there';
const company = lead['Company'] || lead.company || 'your company';
const industry = lead['Industry'] || lead.industry || 'your industry';

// Email subject with personalization
const subject = \`Helping \${company} Grow Their Business\`;

// Email body (customize this template)
const emailBody = \`
Hi \${firstName},

I came across \${company} and was impressed by your work in the \${industry} space.

I wanted to reach out because we specialize in helping businesses like yours [YOUR VALUE PROPOSITION].

Would you be open to a quick 15-minute call to discuss how we can help \${company} [SPECIFIC BENEFIT]?

Looking forward to connecting!

Best regards,
[Your Name]
[Your Company]
[Your Contact Info]
\`.trim();

return {
  json: {
    ...lead,
    emailSubject: subject,
    emailBody: emailBody,
    recipientEmail: lead['Email'] || lead.email,
    recipientName: \`\${firstName} (\${company})\`
  }
};`
          },
          position: [2340, 300]
        }
      })
      .then(
        node({
          type: 'n8n-nodes-base.gmail',
          version: 2.2,
          config: {
            name: 'Send Outreach Email',
            parameters: {
              resource: 'message',
              operation: 'send',
              sendTo: '={{ $json.recipientEmail }}',
              subject: '={{ $json.emailSubject }}',
              emailType: 'text',
              message: '={{ $json.emailBody }}',
              options: {
                ccList: '',
                bccList: ''
              }
            },
            credentials: {
              gmailOAuth2: newCredential('Gmail Account')
            },
            notes: 'Sends personalized outreach email to leads with valid email addresses',
            position: [2640, 300]
          }
        })
      ),
      // False branch: No email - skip
      node({
        type: 'n8n-nodes-base.set',
        version: 3.4,
        config: {
          name: 'Mark as No Email',
          parameters: {
            mode: 'manual',
            assignments: {
              assignments: [
                { id: 'emailStatus', name: 'Email Status', value: 'No email available - skipped', type: 'string' }
              ]
            }
          },
          position: [2340, 500]
        }
      })
    ], {
      name: 'Has Valid Email?',
      parameters: {
        conditions: {
          options: {
            caseSensitive: true,
            leftValue: '',
            typeValidation: 'strict'
          },
          conditions: [
            {
              leftValue: '={{ $json["Email"] || $json.email }}',
              rightValue: '',
              operator: { type: 'string', operation: 'notEquals' }
            },
            {
              leftValue: '={{ $json["Email"] || $json.email }}',
              rightValue: 'N/A',
              operator: { type: 'string', operation: 'notEquals' }
            }
          ],
          combinator: 'and'
        }
      },
      position: [2040, 400]
    })
  )
  .add(
    sticky('## Data Sources for Scraping\n\n**Recommended APIs:**\n- Google Maps/Places API (business listings)\n- Apollo.io (B2B contact data)\n- Hunter.io (email finder)\n- LinkedIn Sales Navigator API\n- Yellow Pages API\n- Yelp Fusion API\n- ScrapingBee/Apify (web scraping)\n\n**Manual Alternative:**\nUpload a CSV file with leads instead of scraping', {
      color: 3,
      position: [700, 600],
      width: 380,
      height: 300
    })
  )
  .add(
    sticky('## Email Best Practices\n\n✅ Personalize each email\n✅ Keep it short and valuable\n✅ Clear call-to-action\n✅ Follow CAN-SPAM compliance\n✅ Use email verification\n✅ Track open/click rates\n\n⚠️ Consider using email warm-up\n⚠️ Limit daily send volume\n⚠️ Monitor bounce rates', {
      color: 4,
      position: [2500, 600],
      width: 340,
      height: 280
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });