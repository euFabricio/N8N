return workflow('lead-scraping-outreach', 'Lead Scraping & Email Outreach')
  .add(
    trigger({
      type: 'n8n-nodes-base.manualTrigger',
      version: 1,
      config: {
        name: 'Start Workflow',
        position: [240, 400]
      }
    })
  )
  // Step 1: Scrape Lead Data
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Scrape Lead Information',
        parameters: {
          mode: 'runOnceForAllItems',
          jsCode: `// SCRAPING GUIDANCE:
// This is a placeholder for your scraping logic. You have several options:
//
// OPTION 1: Use a dedicated scraping service API
// - Apollo.io API (best for B2B leads with email/phone)
// - Hunter.io API (email finding)
// - Clearbit API (company enrichment)
// - LinkedIn Sales Navigator API
// - ZoomInfo API
//
// OPTION 2: Use HTTP Request nodes to scrape websites
// - Combine with HTML parsing in Code node
// - Use CSS selectors to extract data
// - Respect robots.txt and rate limits
//
// OPTION 3: Use browser automation
// - n8n's Puppeteer node for JavaScript-heavy sites
// - Can handle login flows and dynamic content
//
// OPTION 4: Import from CSV/Excel
// - Use Read Binary File + Spreadsheet File node
// - Good for purchased lead lists
//
// EXAMPLE: Simulated scraped data for dental clinics
const scrapedLeads = [
  {
    firstName: 'Dr. Sarah',
    lastName: 'Johnson',
    title: 'Owner & Chief Dentist',
    company: 'Bright Smile Dental Clinic',
    industry: 'Healthcare - Dental Services',
    email: 'sarah.johnson@brightsmile.com',
    mobile: '+1-555-0123',
    companySize: '10-50 employees',
    linkedInProfile: 'https://linkedin.com/in/sarahjohnsondds',
    website: 'https://www.brightsmile.com',
    location: 'California, USA',
    city: 'San Francisco',
    socialMedia: {
      facebook: 'https://facebook.com/brightsmileclinic',
      instagram: 'https://instagram.com/brightsmileclinic',
      twitter: 'https://twitter.com/brightsmile'
    },
    // Additional enrichment data
    scrapedDate: new Date().toISOString(),
    source: 'Google Maps + LinkedIn'
  },
  {
    firstName: 'Dr. Michael',
    lastName: 'Chen',
    title: 'Practice Manager',
    company: 'Family Dental Care',
    industry: 'Healthcare - Dental Services',
    email: 'michael.chen@familydentalcare.com',
    mobile: '+1-555-0456',
    companySize: '5-10 employees',
    linkedInProfile: 'https://linkedin.com/in/michaelchendds',
    website: 'https://www.familydentalcare.com',
    location: 'California, USA',
    city: 'Los Angeles',
    socialMedia: {
      facebook: 'https://facebook.com/familydentalcare',
      instagram: 'https://instagram.com/familydentalcare',
      twitter: ''
    },
    scrapedDate: new Date().toISOString(),
    source: 'Yelp + LinkedIn'
  },
  {
    firstName: 'Dr. Emily',
    lastName: 'Rodriguez',
    title: 'Dental Director',
    company: 'Advanced Orthodontics Center',
    industry: 'Healthcare - Dental Services',
    email: 'emily.rodriguez@advancedortho.com',
    mobile: '', // Not always available
    companySize: '20-50 employees',
    linkedInProfile: 'https://linkedin.com/in/emilyrodriguezdds',
    website: 'https://www.advancedortho.com',
    location: 'California, USA',
    city: 'San Diego',
    socialMedia: {
      facebook: 'https://facebook.com/advancedortho',
      instagram: 'https://instagram.com/advancedortho',
      twitter: 'https://twitter.com/advancedortho'
    },
    scrapedDate: new Date().toISOString(),
    source: 'Google Business + Apollo.io'
  }
];

// Return the scraped leads
return scrapedLeads.map(lead => ({ json: lead }));`
        },
        position: [540, 400],
        notes: 'Replace this with your actual scraping logic using APIs like Apollo.io, Hunter.io, or web scraping tools',
        notesInFlow: true
      }
    })
  )
  // Step 2: Organize data for Google Sheets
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
              {
                id: 'firstName',
                name: 'First Name',
                value: '={{ $json.firstName }}',
                type: 'string'
              },
              {
                id: 'lastName',
                name: 'Last Name',
                value: '={{ $json.lastName }}',
                type: 'string'
              },
              {
                id: 'title',
                name: 'Title/Designation',
                value: '={{ $json.title }}',
                type: 'string'
              },
              {
                id: 'company',
                name: 'Company Name',
                value: '={{ $json.company }}',
                type: 'string'
              },
              {
                id: 'industry',
                name: 'Industry',
                value: '={{ $json.industry }}',
                type: 'string'
              },
              {
                id: 'email',
                name: 'Email',
                value: '={{ $json.email }}',
                type: 'string'
              },
              {
                id: 'mobile',
                name: 'Mobile',
                value: '={{ $json.mobile || "N/A" }}',
                type: 'string'
              },
              {
                id: 'companySize',
                name: 'Company Size',
                value: '={{ $json.companySize }}',
                type: 'string'
              },
              {
                id: 'linkedInProfile',
                name: 'LinkedIn Profile',
                value: '={{ $json.linkedInProfile }}',
                type: 'string'
              },
              {
                id: 'website',
                name: 'Website URL',
                value: '={{ $json.website }}',
                type: 'string'
              },
              {
                id: 'location',
                name: 'Location',
                value: '={{ $json.location }}',
                type: 'string'
              },
              {
                id: 'city',
                name: 'City',
                value: '={{ $json.city }}',
                type: 'string'
              },
              {
                id: 'socialMediaFacebook',
                name: 'Facebook',
                value: '={{ $json.socialMedia?.facebook || "" }}',
                type: 'string'
              },
              {
                id: 'socialMediaInstagram',
                name: 'Instagram',
                value: '={{ $json.socialMedia?.instagram || "" }}',
                type: 'string'
              },
              {
                id: 'socialMediaTwitter',
                name: 'Twitter',
                value: '={{ $json.socialMedia?.twitter || "" }}',
                type: 'string'
              },
              {
                id: 'scrapedDate',
                name: 'Scraped Date',
                value: '={{ $json.scrapedDate }}',
                type: 'string'
              },
              {
                id: 'source',
                name: 'Data Source',
                value: '={{ $json.source }}',
                type: 'string'
              },
              {
                id: 'outreachStatus',
                name: 'Outreach Status',
                value: 'Pending',
                type: 'string'
              }
            ]
          }
        },
        position: [840, 400],
        notes: 'Structures all lead data fields for clean Google Sheets storage'
      }
    })
  )
  // Step 3: Save to Google Sheets
  .then(
    node({
      type: 'n8n-nodes-base.googleSheets',
      version: 4.7,
      config: {
        name: 'Save Leads to Google Sheets',
        parameters: {
          resource: 'sheet',
          operation: 'append',
          documentId: {
            __rl: true,
            mode: 'list',
            value: placeholder('Select your Google Sheet or enter Sheet ID'),
            cachedResultName: 'Lead Database'
          },
          sheetName: placeholder('Enter sheet name (e.g., "Leads" or "Dental Clinics")'),
          options: {
            useAppend: true
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets Account')
        },
        position: [1140, 400],
        notes: 'Appends all lead data to your Google Sheet. Make sure the sheet has matching column headers.'
      }
    })
  )
  // Step 4: Format data for email outreach
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Email Data',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'recipientEmail',
                name: 'recipientEmail',
                value: '={{ $json.email }}',
                type: 'string'
              },
              {
                id: 'recipientName',
                name: 'recipientName',
                value: '={{ $json["First Name"] + " " + $json["Last Name"] }}',
                type: 'string'
              },
              {
                id: 'recipientTitle',
                name: 'recipientTitle',
                value: '={{ $json["Title/Designation"] }}',
                type: 'string'
              },
              {
                id: 'companyName',
                name: 'companyName',
                value: '={{ $json["Company Name"] }}',
                type: 'string'
              },
              {
                id: 'city',
                name: 'city',
                value: '={{ $json.City }}',
                type: 'string'
              },
              {
                id: 'website',
                name: 'website',
                value: '={{ $json["Website URL"] }}',
                type: 'string'
              },
              {
                id: 'emailSubject',
                name: 'emailSubject',
                value: '={{ "Helping " + $json["Company Name"] + " Grow in " + $json.City }}',
                type: 'string'
              },
              {
                id: 'emailBody',
                name: 'emailBody',
                value: `Hi {{ $json["First Name"] }},

I hope this email finds you well. I came across {{ $json["Company Name"] }} and was impressed by your work in the {{ $json.City }} area.

As {{ $json["Title/Designation"] }}, I thought you might be interested in learning how we've helped similar dental practices:

✓ Increase patient bookings by 40%
✓ Improve online visibility and reviews
✓ Streamline appointment scheduling
✓ Enhance patient communication

I'd love to share some specific strategies that could work for {{ $json["Company Name"] }}. Would you be open to a quick 15-minute call next week?

You can learn more about our services at {{ $json["Website URL"] }}.

Best regards,
Your Name
Your Company
Your Contact Info`,
                type: 'string'
              }
            ]
          }
        },
        position: [1440, 400],
        notes: 'Creates personalized email content using lead data with merge fields'
      }
    })
  )
  // Step 5: Send personalized emails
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
            ccList: placeholder('Optional: Add CC emails (comma-separated)'),
            bccList: placeholder('Optional: Add BCC emails for tracking')
          }
        },
        credentials: {
          gmailOAuth2: newCredential('Gmail Account for Outreach')
        },
        position: [1740, 400],
        notes: 'Sends personalized email to each lead. Consider adding delays between sends to avoid spam filters.'
      }
    })
  )
  // Add documentation sticky note
  .add(
    sticky(
      `## Lead Scraping & Outreach Workflow

### Setup Instructions:

**1. SCRAPING OPTIONS:**
   • API Services: Apollo.io, Hunter.io, ZoomInfo, Clearbit
   • Web Scraping: Use HTTP Request + Code nodes
   • Browser Automation: Puppeteer node for dynamic sites
   • Import: CSV/Excel files with Spreadsheet File node

**2. GOOGLE SHEETS SETUP:**
   • Create a Google Sheet with these column headers:
     First Name | Last Name | Title/Designation | Company Name | Industry | Email | Mobile | Company Size | LinkedIn Profile | Website URL | Location | City | Facebook | Instagram | Twitter | Scraped Date | Data Source | Outreach Status

**3. EMAIL BEST PRACTICES:**
   • Personalize subject lines and content
   • Add value in first paragraph
   • Include clear call-to-action
   • Test with small batch first
   • Add delays between sends (use Wait node)
   • Monitor bounce rates and responses

**4. COMPLIANCE:**
   • Follow CAN-SPAM Act / GDPR requirements
   • Include unsubscribe option
   • Only email business contacts
   • Respect opt-out requests

**5. RECOMMENDED ENHANCEMENTS:**
   • Add IF node to filter valid emails
   • Add Wait node between emails (5-10 sec)
   • Add error handling for failed sends
   • Track opens/clicks with email tracking service
   • Add follow-up sequence with Schedule Trigger`,
      {
        color: 4,
        position: [240, 80],
        width: 450,
        height: 580
      }
    )
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });