Viewed MarketingERP.postman_collection.json:1-800
Viewed LeadCreatePage.tsx:1-800
Viewed LeadCreatePage.tsx:801-917
Searched for "useLeadStore"
Viewed useLeadStore.ts:1-234
Searched for "export interface Lead"
Viewed marketing.ts:1-147
Searched for "axios"
Searched for "fetch("
Viewed api-client.ts:1-203
Listed directory services
Listed directory agency
Viewed enquiryService.ts:1-114
Searched for "/api/marketing/"
Listed directory store

I have analyzed the **Postman collection** [MarketingERP.postman_collection.json](file:///d:/ABDUL/GIT/INDRA_ERP/FE/IndraERP/temp/API/MarketingERP.postman_collection.json) (`UserQualifiedLeadsCRUD` endpoint payload) and matched it with the available fields in the **Lead Create Page** [LeadCreatePage.tsx](file:///d:/ABDUL/GIT/INDRA_ERP/FE/IndraERP/src/views/marketing/LeadCreatePage.tsx).

Here is the matching summary, along with the follow-up questions to gain the **85%+ confidence** needed before we proceed with any implementation.

---

### 1. Payload Mapping Comparison

#### Part A: Fields directly mapped (with name changes)
| UI Field (`FormValues`) | API Payload Key | UI Type | API Type | Notes / Translation |
| :--- | :--- | :--- | :--- | :--- |
| `firstName` | `LeadFirstName` | `string` | `string` | Split in UI; combined as `leadName` in local store. |
| `lastName` | `LeadLastName` | `string` | `string` | |
| `email` | `EmailId` | `string` | `string` | e.g. `"kavitha@foyertech.com"` |
| `phone` | `PhoneNo` | `string` | `string` | UI has a dropdown prefix (e.g. `+91`), API has `MobileCountry_Id` (e.g. `"IN"`). |
| `company` | `CompanyName` | `string` | `string` | |
| `jobTitle` | `Job_Title` | `string` | `string` | API also has a `Designation` field. |
| `website` | `WebsiteURL` | `string` | `string` | |
| `industry` | `Lead_Industry` | `string` | `string` | |
| `status` | `Lead_Status` | `string` | `string` | UI values (e.g. `"New"`) vs API values (e.g. `"open"`). |
| `leadSource` | `LeadSource` | `string` | `string` | |
| `noOfEmployees` | `LeadNoOfEmployees` | `string` | `number` | Convert string selection to number. |
| `annualRevenue` | `LeadCompanyTurnOver` | `string` | `number` | UI uses ranges (e.g. `"$2M – $10M"`), API uses float (e.g. `18.5`). |
| `leadScore` | `LeadScore` | `string` | `number` | Convert string input to number. |
| `owner` | `Lead_Owner` | `string` | `string` | API also requires `Lead_Owner_Id` (e.g., `30030`). |
| `noteText` | `LeadDescription` | `string` | `string` | UI uses this for the note editor. |
| `preferredContactMethod` | `Lead_Json.CommunicationMode`| `string` | `string` | Maps into nested `Lead_Json` object. |

#### Part B: UI Fields NOT present in the API Payload
The following fields are collected/stored in the frontend but are missing in the Postman payload structure:
- `rating` (1-5 Star Selection)
- `mobile` (Alternate Mobile number)
- `linkedinProfile` / `twitterProfile`
- `fax`
- `dateOfBirth`
- `sourceDetails`
- `tags` (Array of selected tags)
- `attachments` (File upload state)

#### Part C: API Payload Keys NOT present in the UI
The API has a number of specific qualification and business fields that do not exist in the current UI:
- **Qualification Checklists (MLQ/SLQ):**
  - `LeadMLQStatus` (boolean), `LeadMLQuestions` (`Budget`, `Need`, `Timeline`)
  - `LeadSLQStatus` (boolean), `LeadSLQuestions` (`DecisionMaker`, `PurchaseTimeline`, `Competitor`)
  - `LeadQualifyStatus` (boolean)
- **Detailed Address Fields:** `BuildingDoorNo`, `StreetName`, `AreaName`, `Pincode` (UI collects address via a single `address` textarea).
- **Business Details:** `Salutation`, `LeadType`, `LifeCycleStage`, `Lead_Stage`, `Job_Role`, `Designation`, `Decissionmaker` (boolean), `Yrs_of_Experience`, `Head_Quarter`, `Year_of_Founded`, `Organization_structure`.
- **Budget Qualification:** `Budget_Availability`, `Budget`, `Level_of_detail_provided`, `Previous_purchases`.
- **System / Tracking metadata:** `Maps` (Google Maps URL), `Campaign_Id`, `ContactId`, `Callconnected`, `Deal_Created`, `LeadGrowth`, `prediction`, `Company_status`, `MQL_Qualified_Date`, `SQL_Qualified_Date`, `Created_By`, `Updated_By`.

---

### 2. Follow-Up Questions

To ensure 85%+ confidence before writing any integration code:

1. **How should we handle address splitting?** 
   The UI has a single `address` textarea (e.g., `"12A, MG Road, Anna Nagar, Chennai"`) and a combined `location` text input. The API payload expects individual fields (`BuildingDoorNo`, `StreetName`, `AreaName`, `City`, `State`, `Country`, `Pincode`). 
   * *Should we add individual address fields to the UI form, or parse/split them from the single textarea?*

2. **Where should we store extra UI fields (e.g. `rating`, `tags`, `linkedinProfile`)?**
   * *Should we omit these when submitting to the backend, or should they be stored inside the JSON-serialized `Lead_Json` property?*

3. **How should we handle API-specific fields not in the UI?**
   Many keys (e.g. `LeadMLQuestions`, `LeadSLQuestions`, `Budget`, `Job_Role`, `Decissionmaker`, etc.) are in the Postman payload but have no inputs in the form.
   * *Should we add input fields for them (e.g. a "Qualification Questions" or "Budget Details" tab/section), or should we mock/set default values when submitting?*

4. **API Integration Strategy:**
   Currently, the component interacts only with the local Zustand store `useLeadStore` (which saves mock data).
   * *Would you like us to create a new API service (e.g., `leadService.ts`) utilizing the project's [apiClient](file:///d:/ABDUL/GIT/INDRA_ERP/FE/IndraERP/src/lib/api-client.ts) to communicate with `http://127.0.0.1:8000/api/marketing/UserQualifiedLeadsCRUD/`, and then integrate it into the page submission process?*