return workflow('lead-scraping-outreach', 'Lead Scraping & Email Outreach Workflow')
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
  .then(
    node({
      type: 'n8n-nodes-base.code',
      version: 2,
      config: {
        name: 'Generate Sample Lead Data',
        parameters: {
          mode: 'runOnceForAllItems',
          language: 'javaScript',
          jsCode: `// This is a sample data generator. Replace this with your actual scraping logic.
// You can use HTTP Request node to call scraping APIs like:
// - Apollo.io API
// - Hunter.io API
// - LinkedIn Sales Navigator API
// - Custom web scraping service

const sampleLeads = [
  {
    firstName: 'John',
    lastName: 'Smith',
    title: 'Practice Manager',
    company: 'Bright Smile Dental Clinic',
    industry: 'Healthcare - Dental',
    email: 'john.smith@brightsmile.com',
    mobile: '+1-555-0123',
    companySize: '10-50 employees',
    linkedInUrl: 'https://linkedin.com/in/johnsmith',
    websiteUrl: 'https://www.brightsmile.com',
    facebookUrl: 'https://facebook.com/brightsmile',
    twitterUrl: 'https://twitter.com/brightsmile',
    location: 'California, USA',
    city: 'Los Angeles'
  },
  {
    firstName: 'Sarah',
    lastName: 'Johnson',
    title: 'Dental Director',
    company: 'Family Dental Care',
    industry: 'Healthcare - Dental',
    email: 'sarah.j@familydentalcare.com',
    mobile: '+1-555-0456',
    companySize: '50-100 employees',
    linkedInUrl: 'https://linkedin.com/in/sarahjohnson',
    websiteUrl: 'https://www.familydentalcare.com',
    facebookUrl: 'https://facebook.com/familydentalcare',
    twitterUrl: '',
    location: 'New York, USA',
    city: 'New York'
  },
  {
    firstName: 'Michael',
    lastName: 'Chen',
    title: 'Chief Operating Officer',
    company: 'Advanced Dental Solutions',
    industry: 'Healthcare - Dental',
    email: 'm.chen@advanceddental.com',
    mobile: '',
    companySize: '100-250 employees',
    linkedInUrl: 'https://linkedin.com/in/michaelchen',
    websiteUrl: 'https://www.advanceddental.com',
    facebookUrl: 'https://facebook.com/advanceddental',
    twitterUrl: 'https://twitter.com/advanceddental',
    location: 'Texas, USA',
    city: 'Houston'
  }
];

return sampleLeads.map(lead => ({ json: lead }));`
        },
        position: [540, 400],
        notes: 'REPLACE THIS NODE: Use HTTP Request to call your actual lead scraping API (Apollo.io, Hunter.io, etc.) or web scraping service. This generates sample data for demonstration.',
        notesInFlow: true
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Organize Data for Google Sheets',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'field1',
                name: 'First Name',
                value: '={{ $json.firstName }}',
                type: 'string'
              },
              {
                id: 'field2',
                name: 'Last Name',
                value: '={{ $json.lastName }}',
                type: 'string'
              },
              {
                id: 'field3',
                name: 'Title',
                value: '={{ $json.title }}',
                type: 'string'
              },
              {
                id: 'field4',
                name: 'Company',
                value: '={{ $json.company }}',
                type: 'string'
              },
              {
                id: 'field5',
                name: 'Industry',
                value: '={{ $json.industry }}',
                type: 'string'
              },
              {
                id: 'field6',
                name: 'Email',
                value: '={{ $json.email }}',
                type: 'string'
              },
              {
                id: 'field7',
                name: 'Mobile',
                value: '={{ $json.mobile || "N/A" }}',
                type: 'string'
              },
              {
                id: 'field8',
                name: 'Company Size',
                value: '={{ $json.companySize }}',
                type: 'string'
              },
              {
                id: 'field9',
                name: 'LinkedIn URL',
                value: '={{ $json.linkedInUrl }}',
                type: 'string'
              },
              {
                id: 'field10',
                name: 'Website URL',
                value: '={{ $json.websiteUrl }}',
                type: 'string'
              },
              {
                id: 'field11',
                name: 'Facebook URL',
                value: '={{ $json.facebookUrl || "N/A" }}',
                type: 'string'
              },
              {
                id: 'field12',
                name: 'Twitter URL',
                value: '={{ $json.twitterUrl || "N/A" }}',
                type: 'string'
              },
              {
                id: 'field13',
                name: 'Location',
                value: '={{ $json.location }}',
                type: 'string'
              },
              {
                id: 'field14',
                name: 'City',
                value: '={{ $json.city }}',
                type: 'string'
              },
              {
                id: 'field15',
                name: 'Date Added',
                value: '={{ $now.toFormat("yyyy-MM-dd HH:mm:ss") }}',
                type: 'string'
              }
            ]
          }
        },
        position: [840, 400],
        notes: 'Structures all lead data fields for Google Sheets with proper column names and handles missing values (mobile, social media)'
      }
    })
  )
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
            value: '',
            cachedResultName: ''
          },
          sheetName: placeholder('Enter your Google Sheet name (e.g., "Leads")'),
          options: {
            useAppend: true
          }
        },
        credentials: {
          googleSheetsOAuth2Api: newCredential('Google Sheets Account')
        },
        position: [1140, 400],
        notes: 'Appends each lead as a new row in Google Sheets. Make sure your sheet has headers matching the field names from the previous Set node.'
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.set',
      version: 3.4,
      config: {
        name: 'Prepare Data for Email Outreach',
        parameters: {
          mode: 'manual',
          assignments: {
            assignments: [
              {
                id: 'email1',
                name: 'recipientEmail',
                value: '={{ $json.Email }}',
                type: 'string'
              },
              {
                id: 'email2',
                name: 'recipientFirstName',
                value: '={{ $json["First Name"] }}',
                type: 'string'
              },
              {
                id: 'email3',
                name: 'recipientLastName',
                value: '={{ $json["Last Name"] }}',
                type: 'string'
              },
              {
                id: 'email4',
                name: 'recipientTitle',
                value: '={{ $json.Title }}',
                type: 'string'
              },
              {
                id: 'email5',
                name: 'recipientCompany',
                value: '={{ $json.Company }}',
                type: 'string'
              },
              {
                id: 'email6',
                name: 'recipientCity',
                value: '={{ $json.City }}',
                type: 'string'
              },
              {
                id: 'email7',
                name: 'emailSubject',
                value: '={{ "Helping " + $json.Company + " grow in " + $json.City }}',
                type: 'string'
              },
              {
                id: 'email8',
                name: 'emailBody',
                value: `={{ "Hi " + $json["First Name"] + ",\n\nI hope this email finds you well. I noticed that " + $json.Company + " is doing great work in the " + $json.Industry + " space in " + $json.City + ".\n\nAs " + $json.Title + ", I thought you might be interested in learning how we've helped similar practices in your area increase patient acquisition by 40%.\n\nWould you be open to a brief 15-minute call next week to discuss how we can support " + $json.Company + "'s growth?\n\nBest regards,\nYour Name\nYour Company" }}`,
                type: 'string'
              }
            ]
          }
        },
        position: [1440, 400],
        notes: 'Creates personalized email content using lead data. Customize the emailBody template to match your outreach message.'
      }
    })
  )
  .then(
    node({
      type: 'n8n-nodes-base.gmail',
      version: 2.2,
      config: {
        name: 'Send Personalized Email',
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
        position: [1740, 400],
        notes: 'Sends personalized email to each lead. Consider adding a delay between emails to avoid rate limits.'
      }
    })
  )
  .settings({
    timezone: 'America/New_York',
    saveDataErrorExecution: 'all',
    saveDataSuccessExecution: 'all',
    saveManualExecutions: true
  });