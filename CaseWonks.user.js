// ==UserScript==
// @name         CaseWonks
// @namespace    http://tampermonkey.net/
// @version      0.1.00
// @description  Make CaseWorks less miserable to use.
// @author       McCormickJ
// @match        https://*.caseworkscloud.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=caseworkscloud.com
// @grant        none
// ==/UserScript==

console.time('CaseWonks load time')
const iFramed = window.location !== window.parent.location; if (iFramed || (window.location.href.slice(-4) === ".txt") ) { return };
// const iFramed = window.location !== window.parent.location; if (iFramed || (window.location.href.slice(-4) === ".txt") ) { iframeCSS(); return };
const mainBody = window.parent.document.body, thisPageName = window.location.pathname.split("/")?.at(-1).replaceAll("%20", ""),
      ribbon = document.getElementById('RibbonContainer')
// Array.from(document.querySelectorAll('.s4-ctx'), ele => { if (ele.innerText.trim()) {verbose('.s4-ctx with text: ', ele)} })
const sanitize = {
    evalText(text) { return String(text)?.replace(/\\/g,'').trim() },
    query(query, all = 0) {
        if (!query) { return undefined }
        if (query.nodeType === 1 || query instanceof HTMLElement || query instanceof NodeList || query instanceof HTMLCollection ) { return query }
        if (typeof query !== "string") { verbWarn("sanitize.query: argument 1 invalid: " + query + "\nMust be a valid query string, an HTMLElement or HTMLCollection, or a NodeList."); return undefined; }
        return getSanitizedQuery(query)
        function getSanitizedQuery(queryInput) {
            let queryFromTextInput = ( queryInput.indexOf(',') > -1 || all ) ? document.querySelectorAll( queryInput )
            : queryInput.indexOf('#') === 0 ? document.getElementById( queryInput.slice(1) )
            : document.querySelector( queryInput )
            return ( queryFromTextInput instanceof HTMLElement || queryFromTextInput instanceof NodeList ) ? queryFromTextInput : undefined
        };
    },
    string(stringText) { return String(stringText)?.replace(/[^a-z0-9áéíóúñü \.,'_-]/gim, '') },
    number(num) { return Number(String(num).replace(/[^0-9-.]/gi, '')) || 0 },
    html(htmlText) { return new DOMParser().parseFromString(htmlText, "text/html").documentElement.innerText },
    timeStamp(time) { return String(time)?.trim().replace(/[^apm0-9:,\/ ]/gi, '') }, // [^] = not in list //
    date(inputDate, dateTypeNeeded = "date", preserveToD = false) {
        dateTypeNeeded = dateTypeNeeded.toLowerCase()
        let inputDateTypeof = getTypeof(inputDate)
        if ( inputDateTypeof === "String" && (/^-?\d{1,13}$/).test(inputDate.trim()) ) {
            inputDate = Number(inputDate)
            inputDateTypeof = getTypeof(inputDate)
        };
        switch (dateTypeNeeded) {
            case "date":
                return inputDateTypeof === "Date" ? ( preserveToD ? inputDate : new Date(inputDate.setHours(0,0,0,0)) ) : ( preserveToD ? new Date(inputDate) : new Date(new Date(inputDate).setHours(0,0,0,0)) );
            case "number":
                switch(inputDateTypeof) {
                    case "String": return ( preserveToD ? Date.parse(inputDate) : new Date(inputDate).setHours(0,0,0,0) );
                    case "Date": return ( preserveToD ? inputDate.getTime() : inputDate.setHours(0,0,0,0) );
                    case "Number": return ((Math.log(inputDate) * Math.LOG10E + 1 | 0) === 13 ) ? ( preserveToD ? inputDate : new Date(inputDate).setHours(0,0,0,0) ) : undefined;
                };
                break;
            case "string":
                switch(inputDateTypeof) {
                    case "String": return inputDate;
                    case "Date": return ( preserveToD ? inputDate.toLocaleDateString() : new Date(inputDate.setHours(0,0,0,0)).toLocaleDateString() );
                    case "Number": return ((Math.log(inputDate) * Math.LOG10E + 1 | 0) === 13 ) ? ( preserveToD ? new Date(inputDate).toLocaleDateString() : new Date(new Date(inputDate).setHours(0,0,0,0)).toLocaleDateString() ) : undefined;
                };
                break;
            default:
                return undefined;
        }
    },
    json(jsonObj) { try { if (!jsonObj || jsonObj.indexOf('{') < 0) { return undefined }; return JSON.parse(jsonObj) } catch (err) { console.log(err, jsonObj); return undefined } },
};
const dateFuncs = {
    dayInMs: 86400000,
    formatDate(dateVal, dateFormat = "mmddyy", preserveToD=false) {
        let saneDateVal = sanitize.date(dateVal, 'date', preserveToD)
        if ( [-86400000, -64800000 ].includes(saneDateVal) || Number.isNaN(saneDateVal) ) { return undefined }; // -64800000 === 12/31/1969, epoch date (-86400000 UTC epoch) //
        switch (dateFormat.toLowerCase()) {
            case "inputelement": return saneDateVal.toLocaleDateString('en-CA');
            case "utc": return Date.UTC(saneDateVal.getFullYear(), saneDateVal.getMonth(), saneDateVal.getDate()); // returns MS date //
            case "mdyy": return saneDateVal.toLocaleDateString(undefined, { year: "2-digit", month: "numeric", day: "numeric" });
            case "mdyyyy": return saneDateVal.toLocaleDateString(undefined, { year: "numeric", month: "numeric", day: "numeric" });
            case "mmddyy": return saneDateVal.toLocaleDateString(undefined, { year: "2-digit", month: "2-digit", day: "2-digit" });
            case "mmddyyyy": return saneDateVal.toLocaleDateString(undefined, { year: "numeric", month: "2-digit", day: "2-digit" });
            case "mmddhm": return saneDateVal.toLocaleDateString('en-US', { hour: "numeric", minute: "2-digit", month: "2-digit", day: "2-digit" });
            default: return saneDateVal.toLocaleDateString(undefined, { year: "numeric", month: "2-digit", day: "2-digit" });
        }
    },
    addDays(dateVal, days) {
        let saneDateVal = sanitize.date(dateVal, 'date')
        return saneDateVal.setDate(saneDateVal.getDate() + sanitize.number(days));
    },
    dateDiffInDays(firstDate, secondDate, abs) { // abs doesn't care about direction dates //
        if (!firstDate) { return };
        const utc1 = this.formatDate(firstDate, "utc")
        const utc2 = this.formatDate((secondDate ?? this.today), "utc")
        let msDiff = abs ? Math.abs(utc2 - utc1) : (utc2 - utc1)
        return Math.round(msDiff / this.dayInMs);
    },
    today: new Date(),
};
const nameFuncs = {
    commaNameObject(commaNameO) {
        if (!commaNameO) { return };
        let [ last, first ] = this.toTitleCase( String(commaNameO).trim().replace(/ \w\.?$/g, '') ).split(",").map(str => str.trim())
        return { first, last, full: first + " " + last }
    },
    commaToCommaSpace(str) { return !str ? "" : String(str).trim().replace(/(\w\,)(\w)/g, "$0 $1") },
    toTitleCase(str) { return !str ? undefined : String(str).trim().replace(/[^-\s,]+/g, s => s.charAt(0).toUpperCase() + s.substring(1).toLowerCase()) },
    LastFirstToFirstL(name) { if (!name) { return undefined }; let nameObj = this.commaNameObject(name); return nameObj.first + " " + nameObj.last[0] },
};

const doClick = (element, options={bubbles:true}) => { element = sanitize.query(element); element?.dispatchEvent(new MouseEvent('click', options)) };
const doPointer = (element, options={bubbles:true, defaultPrevented:true, pointerType:"mouse"}) => { element = sanitize.query(element); element?.dispatchEvent(new PointerEvent('click', options)) };
const doInput = (element) => sanitize.query(element)?.dispatchEvent(new Event('input', { bubbles: true }));
const doBlur = (element) => sanitize.query(element)?.dispatchEvent(new Event('blur', { bubbles: true }));

const caseWonksDataSet = {
    data: { ...sanitize.json( localStorage.getItem('caseWonks.data') ) } ?? {}, // set by info found on pages //
    settings: { ...sanitize.json( localStorage.getItem('caseWonks.settings') ) } ?? {}, // set by user input //
    updateInfo(dataOrSettings, infoKey, infoValue) { // keyName, newValue or "delete"
        infoValue === "delete" ? delete this[dataOrSettings][infoKey] : this[dataOrSettings][infoKey] = infoValue
        localStorage.setItem( 'caseWonks.' + dataOrSettings, JSON.stringify(this[dataOrSettings]) )
    },
};

verbose(caseWonksDataSet.data)
verbose(caseWonksDataSet.settings)
const page = new Map([// Doesn't follow .ms-listviewtable pattern: Appeals, author,
    ['AllDocsEFC90days.aspx', { alias: 'AllEFCNinetyDays', primaryTableLoc: 'td#scriptWPQ2 > table.ms-listviewtable:is([summary="MNsure EFC"], [summary="FSE Electronic File Cabinet"])', singleTable: 1 }],
    ['AllItems.aspx', { alias: 'AllItems', primaryTableLoc: 'td#scriptWPQ1 > table[summary="Document Processing Center"].ms-listviewtable', singleTable: 1, }],
    ['Appeals.aspx', { alias: 'Appeals', primaryTableLoc: 'table.ms-webpartPage-root', singleTable: 1, }],
    ['AllDPCDocuments.aspx', { alias: 'AllDpcDocs', primaryTableLoc: 'td#scriptWPQ1 > table[summary="Document Processing Center"].ms-listviewtable', singleTable: 1, }],
    ['author.aspx', { alias: 'Author', primaryTableLoc: 'td#scriptWPQ2 > table[summary="Document Processing Center"]', }],
    ['CaseFile.aspx', { alias: 'CaseFile', primaryTableLoc: '#DPC table table.ms-listviewtable', secondaryTableLoc: '#scriptWPQ7 > table.ms-listviewtable, #scriptWPQ3 > table.ms-listviewtable' }],
    // ['CaseFile.aspx', { alias: 'CaseFile', primaryTableLoc: '#DPC table table.ms-listviewtable', secondaryTableLoc: '#scriptWPQ7 > table.ms-listviewtable' }],
    ['DocBox.aspx', { alias: 'DocBox', primaryTableLoc: 'td#scriptWPQ2 > table[summary="Document Processing Center"].ms-listviewtable', singleTable: 1, }],
    ['DocBoxView.aspx', { alias: 'DocBoxView', }],
    ['DocumentDiscovery.aspx', { alias: 'DocDisc', primaryTableLoc: '.ms-webpart-zone.ms-fullWidth:has(table[summary])', }],
    ['DocumentDiscoveryDPC.aspx', { alias: 'DocDiscDPC', primaryTableLoc: 'table[summary="Document Processing Center"].ms-listviewtable', singleTable: 1 }],
    ['FSEDocumentDiscoveryEFC.aspx', { alias: 'DocDiscDPC', primaryTableLoc: 'table[summary="Document Processing Center"].ms-listviewtable', singleTable: 1 }],
    // ['DocumentDiscoveryEFC.aspx', { alias: 'DocDiscDPC', primaryTableLoc: 'table[summary="Document Processing Center"].ms-listviewtable', singleTable: 1 }],
    ['eSignDocuments.aspx', { alias: 'eSign', primaryTableLoc: 'td#scriptWPQ2 > table[summary="Document Processing Center"]', singleTable: 1, }],
    ['Home.aspx', { alias: 'HomePage', primaryTableLoc: 'div.ms-webpart-zone.ms-fullWidth:has(#divAPNMain)' }],
    ['MyRecentEFCDocuments30days.aspx', { alias: 'RecentEFC', primaryTableLoc: 'td#scriptWPQ2 > table.ms-listviewtable:is([summary="MNsure EFC"], [summary="FSE Electronic File Cabinet"])', singleTable: 1 }],
    ['NCTRecycleBin.aspx', { alias: 'Trash', primaryTableLoc: 'table.ms-webpartPage-root #WebPartWPQ5 table.ms-listviewtable', singleTable: 1 }],
    // ['NCTRecycleBin.aspx', { alias: 'Trash', primaryTableLoc: 'table.ms-webpartPage-root #WebPartWPQ5 table.ms-listviewtable', secondaryTableLoc: 'table.ms-webpartPage-root #WebPartWPQ8 table.ms-listviewtable' }],
    ['PendingStatus.aspx', { alias: 'Pending', primaryTableLoc: 'td#scriptWPQ2 > table[summary="Document Processing Center"].ms-listviewtable', singleTable: 1, }],
    ['PersonalViews.aspx', { alias: 'Subs', primaryTableLoc: 'div#WebPartWPQ1', singleTable: 1 }],
    ['Print2NCT.aspx', { alias: 'Print', }],
    ['Scan.aspx', { alias: 'Scan' }],
    ['Subscriptions.aspx', { alias: 'Subs', primaryTableLoc: '#scriptWPQ1', singleTable: 1 }],
    // ['Subscriptions.aspx', { alias: 'Subs', primaryTableLoc: 'div#WebPartWPQ1', singleTable: 1 }],
    ['ViewbyDocSet.aspx', { alias: 'ViewbyDocSet', primaryTableLoc: 'td#scriptWPQ2 > table[summary="Document Processing Center"]', }],
    ['ViewByChildSupportEdition.aspx', { alias: 'CSE', subdomain: 'cse' }],
    ['ViewByFinancialServicesEdition.aspx', { alias: 'FSE', subdomain: 'fse' }],
    ['ViewByMNsureEdition.aspx', { alias: 'MSE', subdomain: 'mse' }],
    ['ViewBySocialServicesEdition.aspx', { alias: 'SSE', subdomain: 'sse' }],
    ['WorkingDocuments.aspx', { alias: 'WorkingDocs', primaryTableLoc: 'td#scriptWPQ1 > table[summary="Document Processing Center"].ms-listviewtable', singleTable: 1, }],
    // ['', { alias: '', }],
    // ['', { alias: '', }],
    // ['', { alias: '', }],
]).get(thisPageName) ?? { alias: 'general' };

mainBody.classList.add(page.alias, 'CaseWonks')
const currPageEditionCode = window.location.host.split(".")[0]?.toLowerCase()
page.alias.includes('HomePage') && localStorage.setItem( 'editionLocation', currPageEditionCode )
const editionLocation = ( page.hasOwnProperty('subdomain') ? page.subdomain : [ "fse", "mse", "cse", "sse", "nct" ].includes(currPageEditionCode.slice(0, 3)) ? currPageEditionCode : localStorage.getItem('editionLocation') )
const editionCode = editionLocation.slice(0, 3), countyCode = editionLocation.slice(3);

const edition = new Map([
    ['fse', { SOR: "MAXIS", caseNumFormat: new RegExp("^\\d{1,8}$"), notFound: "Not Found/No Data", docDiscSearch: "MAXIS" }],
    ['mse', { SOR: "MNSure", caseNumFormat: new RegExp("^\\d{8}$"), notFound: "Not Found/No Data", docDiscSearch: "InCase" }],
    ['cse', { SOR: "PRISM", caseNumFormat: new RegExp("^\\d{10} ?\\d{2}$"), notFound: "Not Found/No Data", }],
    ['sse', { SOR: "SSIS", caseNumFormat: new RegExp("\\d+"), notFound: "Not Found/No Data", }]
]).get(editionCode)

const gbl = {
    eles: {
        navContainer: createNewEle('div', { id: "wonksNavContainer", classList: "wonks" }),
        homePageLink: createNewEle('a', { textContent: "Home Page", id: "homePageLink", }),
        newTabFieldDiv: createNewEle('div', { id: "newTabFieldDiv" }),
        newTabField: createNewEle('input', { id: "newTabField", autocomplete:"off", classList: "form-control", placeholder: "Case #", pattern: "^[0-9]{1,12}$", style: "width: 13ch;", tabIndex: "-1", }),
        wonksCFButton: createNewEle('button', { id: "wonksCFButton", textContent: "CF", classList: "wonks-button", title: "Opens CaseFile page for Case #" }),
        wonksDDButton: createNewEle('button', { id: "wonksDDButton", textContent: "DD", classList: "wonks-button", title: "Opens DocumentDiscovery page for Case #" }),
        caseHistory: createNewEle('datalist', { id: "caseHistory", style: "visibility: hidden;" }),
        caseWonksVersion: createNewEle('div', { id: "caseWonksVersion", textContent: GM_info.script.name + ' v' + GM_info.script.version, classList: "wonks" }),
        clickedCount: createNewEle('span', { id: "clickedCount" }), clickedCountCont: createNewEle('span', { id: "clickedCountCont", classList: "wonks" } ), docCountLabel: createNewEle('span', { textContent: "Doc Count: " }),
        mySubsLink: createNewEle('li'),
    },
    sideNav: {
        menu: mainBody?.querySelector('#ctl00_PlaceHolderLeftNavBar_QuickLaunchNavigationManager .ms-core-listMenu-root'),
        hrefs: {
            docProcessCenter: "/Document Processing Center/Forms/DocBox View.aspx",
            recentEFC: "/FSE Electronic File Cabinet",
            scanBarcode: "/_layouts/15/NCT.Scan/Scan.aspx?Source=/CWRF/Home.aspx",
            taxonomyList: "https://nctcentralstlouis.caseworkscloud.com/DocType/Forms/View%20By",
            subsLink: "/Lists/Subscription/Subscriptions.aspx",
        },
        moveToBottom: {
            newCwLink: "https://nct1170.zendesk.com/hc/en-us/categories/38940899237268-New-in-CaseWorks",
            cwKnowBase: "https://nct1170.zendesk.com/hc/en-us",
            cwVideos: "https://nct1170.zendesk.com/hc/en-us/categories/38472620821268-Training-Videos",
        },
        expandos: {},
    },
    // popup: {
    //     css: {
    //         scope: "@scope (.ms-formtable) { :scope {",
    //         // changeDisplays: "td > span, input, select { display: inline-block !important; }",
    //         // changeBordersPadding: "input, select { border: 0 !important; height: 20px; padding: 0 5px !important; }",
    //         // outlines: "input:is([type=text], [type=button]), select { outline: 1px solid #ababab; }",
    //         // formLabelBody: ".ms-formlabel, .ms-formbody { padding: 0 10px !important; border-block: 5px solid transparent !important; }",
    //         // uiAutoComplete: ".ui-autocomplete-input { font-size: inherit !important; }",
    //         // wonksButtonInline: ".wonks-button-inline { padding: 3px 7px !important; }",
    //         // radioAlignment: ".wonks-radio { margin-block: 0; align-self: center; }",
    //         closure: "} }",
    //     },
    // },
    refVars: {
        currentTbody: undefined, primaryTableLoc: undefined, secondaryTableLoc: undefined,
        highlight: { selectedClass: "" },
        lastCaseNum: "",
        wonksSubAssistLS: sanitize.json(localStorage.getItem('CaseWonks.subAssist')),
        edition: new Map([
            ['fse', { SOR: "MAXIS", caseNumFormat: new RegExp("^\\d{1,8}$"), notFound: "Not Found/No Data", docDiscSearch: "MAXIS" }],
            ['mse', { SOR: "MNSure", caseNumFormat: new RegExp("^\\d{8}$"), notFound: "Not Found/No Data", docDiscSearch: "InCase" }],
            ['cse', { SOR: "PRISM", caseNumFormat: new RegExp("^\\d{10} ?\\d{2}$"), notFound: "Not Found/No Data", }],
            ['sse', { SOR: "SSIS", caseNumFormat: new RegExp("\\d+"), notFound: "Not Found/No Data", }]
        ]).get(editionCode),
    },
    icons: { priority: "🚩", fileToEFC: "📁", reviewed: "🔍", file: "📄", checkmark: "✔", copySymbol: "❐", }
};
gbl.eles.clickedCountCont.append(gbl.eles.docCountLabel, gbl.eles.clickedCount);

const docTypeSwaps = {
    notification: ["Notification - ", ""],
    parenShortcuts: ["\\([A-Za-z]+\\)$", ""],

    // Form numbers //
    fseForm: ["FSE[0-9]{1,3}[A-Z]? ", ""],
    eaForm: ["EA[0-9]{1,3}[A-Z]? ", ""],
    dhsForm: ["(?: - )?DHH?S ?[0-9]{1,6}\\w? ?", ""],
    slfForm: ["SLF[P]?[0-9]{1,3} ", ""],
    dForm: ["D[0-9]{3} ", ""],
    mail: ["MAIL00\\d ", ""],

    // Incoming portal docs, client initiated //
    portal100: [`Portal100 General Identity "Birth Certificates, DL, Passport, Social Security Card, Immigration, Guardianship, Marriage Certification, etc\\."`, "Portal doc: ID, BC, etc."],
    portal200: [`Portal200 General Income \\"Paystubs, W2’s, Tax Returns, Employer Statements, Self- Employment, SSI, etc\\.\\"`, "Portal doc: Income"],
    portal300: [`Portal300 General Assets "Vehicle Title, Bank Statements, Life Insurance Policy, 401k Account, etc\\."`, "Portal doc: General Assets"],
    portal400: [`Portal400 General Proof of Residency "Utility Bills, Rent, Lease Agreement, Eviction Notice, Home-Owner's Insurance, etc\\."`, "Portal doc: Residency"],
    portal500: [`Portal500 General Medical "Medical Bills, Pregnancy Verification, Medical Insurance Card, Medical Opinion, Drug Test, etc\\."`, "Portal doc: Medical"],

    // Releases //
    roiAssets: ["Authorization for Release of Information About Assets", "RoI: Assets"],
    roiEmployment: ["Authorization for Release of Employment Information", "RoI: Employment"],
    roiGeneral: ["General (?:Consent\\/)?Authorization for Release of Information", "RoI: General"],
    roiMnPower: ["Minnesota Power Authorization for Release of Information", "RoI: MN Power"],
    roiShare: ["Authorization to Share Information", "Auth to Share Info"],
    roiShelter: ["Authorization for Release of Information About Residence and Shelter Expenses", "RoI: Residence\/Shelter Expenses"],

    // General //
    appealDecision: ["Appeal Decision \\(App Dec\\)", "Appeal Decision"],
    appealsSummaryPacket : ["Appeals Summary and Supporting Docs Packet", "Packet: Appeals Summary, Supporting Docs"],
    bsIdentity: ["1\\.1 BULK SCAN - Enumeration-Identity", "General Identity (BS)"],
    brAuth: ["Authorization to Request Birth Records", "Auth to Request Birth Records"],
    ftiConsent : ["Consent to Access Federal Tax Information", "Consent to Access Fed Tax Info"],
    mandVendReq: ["Mandatory Vendor Form Request for Information", "Req: Mandatory Vendor Form Info"],
    mergeMail: ["Merge For Mailing \\(Delete after Mailing or Printing\\)", "Merge for Mail - Delete"],
    miscCorr: ["Miscellaneous Correspondence \\(MC\\)", "Misc\. Correspondence"],
    otherBenReq: ["Notice to Apply for Other Maintenance Benefits", "Requirement to Apply for Other Benefits"],
    pictureId: ["Drivers License \\(DL\\) - State ID", "State ID"],
    privacyPrac: ["Notice of Priv Practices and Notice of Rights and Resp", "Notices: Privacy, Rights, Resp."],
    residenceOther: ["Other Residence", "Residence/Shelter"],
    residence: ["Shelter\\/Residence Verification", "Residence/Shelter"],
    schoolAttend: ["Request for Verification of School Attendance/Progress", "Req: School Attendance Verif"],
    specialDiet: ["Request for Special Diet Information", "Req: Special Diet Info"],
    ssVerifResponse: ["Social Security Verification- SSA Response", "SSA Verification Response"],
    vetsAdmin: ["- Veterans Admin", ""],

    // General Acrynyms //
    eft: ["Electronic Funds Transfer", "EFT"],
    socialSecurity: ["Social Security", "SS"],

    //// FSE ////

    // BA //
    baApp: ["Burial Assistance Application", "Burial Assistance App"],

    // CCAP //
    ccap7054: ["MFIP\\/DWP Employment Services Child Care Request", "ES to CCAP 7054"],
    ccapCafAddendum: ["- Child Care Addendum", "Addendum - CCAP"],
    ccapCRF : ["Child Care Assistance Program - Change Report Form", "Change Report - CCAP"],
    ccapEduPlan: ["SLC CCAP Education Plan 9\\.24", "CCAP Education Plan"],
    ccapLnlAck: ["Parent Acknowledgement When Choosing a Legal Nonlicensed Provider", "LNL Acknowledgement"],
    ccapMedForm: ["CCAP Medical Condition Documentation Form", "CCAP Medical Condition Doc Form"],
    ccapRedet: ["Redetermination Form", "Redetermination"],

    // CS //
    csEndGc: ["Request to End Child Support Good Cause", "Request to End CS Good Cause"],
    csGc: ["Cooperation with Child Support Enforcement", "CS Good Cause"],
    csGcExemptionInfo: ["Important Information about Your Request for a Child Support Good Cause Exemption", "Info: CS Good Cause Req."],
    csGcExemptionInfoReq: ["Child Support Good Cause Exemption", "Req: CS Good Cause Additional Info."],
    csGcE: ["Child Support Good Cause Exemption", "CS Good Cause"],
    csReferral: ["Referral to Support and Collections", "CS Referral"],

    // FNW //
    fnwNonSSI: ["Interim Assistance Authorization \\(non-SSI\\)", "Non-SSI Interim Assist. Auth"],
    fnwSSI: ["SSI Interim Assistance Authorization", "SSI Interim Assist. Auth"],
    fnwSudTreatVerif: ["General Assistance Verifying Participation in Substance Use Disorder Treatment", "GA Verifying Partic. in SUD Treatment"],

    // Fraud //
    fraudFound: ["SUMMARY OF INVESTIGATIVE FINDINGS", "Summary of Investigative Findings"],
    fraudMfipOverpayment: ["Computation of MFIP Overpayment Worksheet", "MFIP Overpayment Worksheet"],
    fraudRef: ["Fraud Prevention Investigation Referral", "FPI Referral"],

    // LTC //
    ltcCountyComm: ["Long-Term Care\\/County Communication Form", "LTC / County Communication"],
    ltcEligCommForm: ["Lead Agency Assessor\\/Case Manager\\/Worker LTC Communication Form", "LTC Supports Elig Comm"],
    ltcEligCommFormPt2: ["5181 Lead Agency Financial Wkr Pt 2", "LTC Supports Elig Comm Pt2"],
    ltcMaApp: ["Application for Medical Assistance for Long-Term-Care Services \\(MA-LTC\\)", "MA-LTC Application"],
    ltcMaAssessment: ["Asset Assessment for Medical Assistance \\(MA\\) - Payment of Long-Term Care \\(LTC\\) Services", "MA-LTC Asset Assessment"],
    ltcPayReq: ["Request for Payment of Long-Term Care Services", "LTC Svcs Payment Request"],
    ltcPayReqFca: ["MHCP Payment of Long-Term Care Services \\(Families with Children and Adults\\)", "LTC Svcs Payment Request (FCA)"],
    ltcPhysCert: ["PHYSICIAN CERTIFICATION", "Physician Certification"],

    // SNAP/Cash //
    fsAssets: ["Signed Personal Statement about Assets for MFIP,DWP,GA,MSA, and GRH Programs", "Assets Statement form"],
    fsCRF : ["Change Report Form for SNAP", "Change Report - SNAP"],
    fsLateRenew: ["Notice of Late or Incomplete Household Report Form Health Care Renewal Form or Combined Six-Month Report", "Notice of late HRF/HCR/CSMR"],
    fsSchoolVer: ["School Attendance Verification", "School Attend Ver."],
    mfipCRF : ["Change Report Form For Cash Programs", "Change Report - Cash"],
    mfipEsReferral: ["Employment Services$", "ES Referral"],
    mfipEsProviderChoice: ["MFIP- ES Provider Choice Form", "MFIP: ES Provider Choice Form"],
    mfipMedOpinion : ["Req for Medical Opinion- Family CASH", "Req: Medical Opinion - Cash"],
    mfipSanctionIntent : ["MFIP INTENT TO SANCTION", "MFIP Intent to Sanction"],
    paDenial: ["Notice of Denial for Public Assistance Applicants or Recipients", "PA Notice of Denial"],
    selfEmployNonExpand: ["- Self-Employment Report Form Non-Expandable", "Self-Employment Report Form"],

    // FSE Acrynyms //
    bsfCcapAcrynym: ["Basic Sliding Fee( \\(BSF\\))?", "BSF"],
    cafAcrynym: ["Combined Application(?: Form)?(?: \\(CAF\\))?(?: -)?", "CAF"],
    ccapAcrynym: ["(?:Minnesota )?Child Care Assistance( Program)?(?: \\(CCAP\\))?", "CCAP"],
    gaFnwAcrynym: ["General Assistance", "GA"],
    mfipAcrynym: ["Minnesota Family Investment Program \\(MFIP\\)", "MFIP"],
    snapAcrynym: ["(?:the )?Supplemental Nutrition Assistance Program(?: \\(SNAP\\))?", "SNAP"],
    sudFnwAcrynym: ["Substance Use Disorder", "SUD"],


    //// MSE ////

    mseAddNewborn: ["RG3F012 IM MNS R3 3907C Add a Newborn", "Add a Newborn"],
    mseAddMember: ["RG3F011 IM MNS R3 3907B Add a New Household Member", "Add a New HH Member"],
    mseAuthRep: ["Giving Permission for Someone to Act on My Behalf", "Auth Rep (HC)"],
    mseCertainPopElig: ["Request for Information to Determine Eligibility for Certain Populations", "Req: Info to Determine Elig for Certain Pops"],
    mseMhcpIfo: ["MHCP Information Needed for Reported Changes", "MHCP Info Needed"],

    // HC //
    hcApp: ["HC Application for Certain Populations", "HC App for Certain Pops"],
    hcCEHI: ["Determination of Cost Effectiveness", "CEHI Determination"],
    hcDischargeInfo: ["Individual Discharge Information Sheet", "Individual Discharge Info Sheet"],
    hcFinInfoAuth: ["Obtain Financial Information from the Asset Verification Service", "AVS Financial Info Auto"],
    hcLiquidAssets: ["Liquid Assets\\(Bank, Credit Union, Stocks, Bonds, etc\\)", "Liquid Assets (Bank, stocks, etc.)"],
    hcLtcRenew: ["Renewal for People Receiving Long-Term Care Services", "Renewal for People Receiving LTC"],
    hcMcoMembAddr : ["MCO Member Address Change Report Form", "MCO Member Address Change"],
    hcNewMember: ["New Household Member or Applicant Request Form", "Req: New HC HH Member/Applicant"],
    hcRenewal: ["Combined Annual Renewal For Certain Populations", "Combined Renewal for Certain Pops"],
    hcReqAnnuityInfo: ["MHCP Required Annuity Information", "Required Annuity Info"],
    hcReqPlan: ["Request for Group Health Plan Information", "Req: Group Health Plan Info"],
    hcReqEmployeePlan: ["Request for Employees Group Health Plan Information", "Req: Employee Group Health Plan Info"],

    // MSE Acrynyms //
    fcaAcrynym: ["Families with Children and Adults", "FCA"],
    maFcaAcrynym: ["Medical Assistance for Families with Children and Adults \\(MA-FCA\\)", "MA-FCA"],
    mhcpAcrynym: ["(?:MHCP \\()?Minnesota Health Care Programs(?:\\))?", "MHCP"],

    // groupName: ["", ""],
};
const docTypeRegExp = new RegExp( Object.entries(docTypeSwaps).map(([group, [regExPattern,]=[]] = []) => "(?<"+group+">"+regExPattern+")").join("|"), "g" )
const theadSwaps = new Map([ // Should specific pages have custom names? Like DocBoxView: Name -> DocBox; Subs: Title -> Client Alias
    ["Confirmation Number", { textContent: "Conf#", }],
    ["Created By", { textContent: "Creator", }],
    ["Date Received", { textContent: "Received", }],
    ["Integrated Case", { textContent: "Int#", }],
    ["Item Child Count", { textContent: "Item Count" }],
    ["First Name", { textContent: "First", }],
    ["Last Name", { textContent: "Last", }],
    ["Modified By", { textContent: "Modifier", }],
    ["Name", { textContent: "Link", }],
    ["P", { textContent: gbl.icons.priority, title: "Priority" }],
    ["Pend Date", { textContent: "Pend", }],
    ["Pending Status", { textContent: "Status", }],
    ["Reviewed", { textContent: gbl.icons.reviewed, }],
    // ["Reviewed", { textContent: "Rev", }],
    ["Short Note/Next Step", { textContent: "Short Note", }],
    ["Title", { textContent: (page.alias === "Subs" ? "Subscription Alias" : "DocType"), }],
    ["Type", { textContent: gbl.icons.file, }],
    // ["", { textContent: "" }],
]);
const patterns = {
    byEmail: '(?:by [A-Za-z0-9_.+-]+\\@[A-Za-z]+\\.[A-Za-z]{2,4})?',
    email: '[A-Za-z0-9_.+-]+\\@[A-Za-z]+\\.[A-Za-z]{2,4}',
    date: '[0-9]{1,2}\\/[0-9]{1,2}\\/[0-9]{1,4}',
    time: '[0-9]{1,2}:[0-9]{1,2}:[0-9]{1,2} [AP]M',
    phone: '1?[0-9]{10}',
    faxAgain: '(?:[\\s\\xA0]+\\+?1?[0-9]{3}[\\s\\xA0-]?[0-9]{3}[\\s\\xA0-]?[0-9]{4})?',
    space: '[\\s\\xA0]*?', // " + patterns.____ + "
};
const shortNoteSwaps = { // ["new RegExp", "replacement"/function, "shortNoteMiniName"] // Assume the space after an email address is not a whitespace character and use patterns.space instead. //
    mnbConf: ["[0-9]{10}_[A-Z0-9_]+_", "", ""],
    itemId: ["Item ID\\:[0-9]+ not found\\.", "", ""],
    inclDHS: [" incl DHS ?[0-9]{4}\\w?$", "", ""],
    oldDHSform: [" - DHS ?[0-9]{4}[]\\w?$", "", ""],
    imEarned: ["IM Earned Income Verification", "", ""],
    recdVia: ["\\.Received via", ". Rec'd: ", "Rec'd"],
    sentVia: ["\\.Sent via", ". Sent: ", "Sent"],
    returnedMailOPEX: (caseWonksDataSet.settings.showOpexSnSetting ? ["Returned Mail-\\d+\\b", "", ""] : ["(?:Returned Mail|OPEX)(?:-\\d+)?\\b", "", ""]),
    // returnedMailOPEX: ["(?:Returned Mail|OPEX)-\\d+\\b", "", ""],
    mergedDeleted: ["This document was merged with another document and the user selected Delete Original Document\\.?", "Doc merged; original deleted.", "Merged"],
    movedCopied: ["(Moved|Copied) from ([A-Z]{3})(?: [A-Za-z. ]+) " + patterns.byEmail + patterns.space + "on (" + patterns.date + ") " + patterns.time + "\\.", (match, movedCopied, source, date) => movedCopied + " from " + source + " " + dateFuncs.formatDate(date, "mdyy") + ".", "Moved"],
    portalIn: ["Document uploaded via Public Portal on " + patterns.date + " " + patterns.time + " " + patterns.byEmail + patterns.space + "and retrieved by Portal Integration on (" + patterns.date + ") " + patterns.time + "\\.?", (fullStr, dateMatch) => "Portal in " + dateFuncs.formatDate(dateMatch, "mdyy") + ".", "Portal In"],
    portalOut: ["Public Portal - " + patterns.email + patterns.space + "was sent this on (" + patterns.date + ") " + patterns.time + "\\.", (fullStr, dateMatch) => "Portal out " + dateFuncs.formatDate(dateMatch, "mdyy") + ".", "Portal Out"],
    checkedIn: ["Document was checked-in by System at (" + patterns.date + ") " + patterns.time + "\\.", (fullStr, dateMatch) => "Checked-in " + dateFuncs.formatDate(dateMatch, "mdyy") + ".", "Checked-in"],
    sysAcctRecd: ["A[0-9]{9,10}_(?<name1>[A-Z]+)(?:[A-Z]?[0-9_])+(?<name2>[A-Za-z]+)?(?:_(?:doc)?\\d_?of_?\\d)?\\.(?<fileType>\\w{3,4}) by System Account on (?<date>" + patterns.date + ") " + patterns.time + "\\.?", (match, name1, name2, fileType, date) => "System rec'd " + (name2 ?? name1) + " " + fileType + " on " + date + ".", "Sys Rec'd"],
    doc_of_: ["\\b[0-9]{9,10}_doc\\d_?of_?\\d__", "", ""], // needs to be after sysAcctRecd //
    faxToFrom: ["\\*TO:" + patterns.space + "\\+?" + patterns.phone + " FROM:" + patterns.space + "(" + patterns.phone + ")" + patterns.faxAgain + "(?: eFax)?", "Fax from $1.", "Fax"],
    webDoc: ["^Web(?:-[0-9]+)?$", "Website import.", "Website"],
    autoCopy: ["Auto-Copy from ([A-Z]{3}): (?:SSN|MAXIS) match", "Auto-copy from $1.", "Copied"],
};
const shortNoteRegExp = new RegExp( Object.entries(shortNoteSwaps).map(([group, [regExPattern,]=[]] = []) => "(?<"+group+">"+regExPattern+")").join("|"), "g" )
const taxonomySwaps = new Map([
    ["00 - Marked for Deletion", "Marked for Deletion"],
    [ "1.1 IM - Enumeration-Identity", "1.1\xA0Identity" ],
    [ "1.2 IM - Confidential-Medical", "1.2\xA0Conf.\xA0Med." ],
    [ "1.21 IM - Substance Use Disorder", "1.21 Subs\xA0Use\xA0Dis" ],
    [ "1.3 IM - File Retention Data", "1.3\xA0File\xA0Retent." ],
    [ "1.31 IM - Misc. County Specific", "1.31\xA0Own\xA0Docs" ],
    [ "1.32 IM - Fraud", "1.32\xA0Fraud" ],
    [ "1.33 IM - Collections and Overpayments", "1.33 Overpayments" ],
    [ "1.4 IM - Application", "1.4\xA0IM\xA0Apps" ],
    [ "1.5 IM - Income", "1.5\xA0Income" ],
    [ "1.6 IM - Assets", "1.6\xA0Assets" ],
    [ "1.7 IM - Residency", "1.7\xA0Residency" ],
    [ "1.8 IM - Other Dept Comm", "1.8\xA0IM\xA0Comms" ],
    [ "1.81 IM - Child Support", "1.81\xA0CS" ],
    [ "1.82 IM - LTC-GRH", "1.82\xA0LTC-GRH" ],
    [ "1.83 IM - ES", "1.83\xA0Emp\xA0Svcs" ],
    [ "1.9 IM - Insurance-Correspondence", "1.9\xA0Ins-Corr" ],
    [ "1.91 IM - Misc-Bulk Scanning", "1.91\xA0Misc\xA0Bulk" ],
    [ "2.0 SA - Subsidized Adoption", "2.0 Sub\xA0Adoption" ],
    [ "2.1 SA - Citizenship-Identity", "2.1 Adoption\xA0Identity" ],
    [ "2.2 SA - Application", "2.2 Adoption\xA0Apps" ],
    [ "2.3 SA - Child Support", "2.3 Adoption\xA0CS" ],
    [ "2.4 SA - Miscellaneous", "2.4 Adoption\xA0Misc" ],
    [ "3.0 FC - Foster Care", "3.0 Foster\xA0Care" ],
    [ "3.1 FC - Citizenship-Identity", "3.1 Foster\xA0Identity" ],
    [ "3.2 FC - App-Income-Assets", "3.2 Foster\xA0App+" ],
    [ "3.3 FC - Court Orders", "3.3 Foster Court\xA0Orders" ],
    [ "3.4 FC - Placement Form", "3.4 Foster Placements" ],
    [ "3.5 FC - Child Support", "3.5 Foster\xA0CS" ],
    [ "3.6 FC - Placement Fee", "3.6 Foster Placement\xA0Fees" ],
    [ "3.7 FC - Miscellaneous", "3.7 Foster Misc" ],
    [ "4.0 CCAP - Provider Files", "4.0 CCAP Provider\xA0Files" ],
    [ "4.1 CCAP - Providers Reg", "4.1 CCAP Provider\xA0Reg" ],
    [ "4.2 CCAP - Credentials", "4.2 CCAP Provider\xA0Creds" ],
    [ "4.3 CCAP - Provider Rates", "4.3 CCAP Provider\xA0Rates" ],
    [ "5.0 CCAP - Child Care Assistance", "5.0\xA0CCAP" ],
    [ "5.1 CCAP - Enumeration-Identity", "5.1 CCAP\xA0Identity" ],
    [ "5.2 CCAP - File Retention", "5.2\xA0CCAP Own\xA0Docs" ],
    [ "5.3 CCAP - Application", "5.3\xA0CCAP\xA0Apps" ],
    [ "5.4 CCAP - Authorized Activity", "5.4\xA0CCAP\xA0Act." ],
    [ "5.5 CCAP - Child Support", "5.5 CCAP\xA0CS" ],
    [ "5.6 CCAP - Child Provider", "5.6 CCAP\xA0Provider" ],
    [ "6.0 KA - Kinship Assistance", "6.0 Kinship\xA0Assist." ],
    [ "6.1 KA - Citizenship-Identity", "6.0 Kinship\xA0Identity" ],
    [ "6.2 KA - Application", "6.2 Kinship\xA0Apps" ],
    [ "6.3 KA - Child Support", "6.3\xA0Kinship\xA0CS" ],
    [ "6.4 KA - Court Documents", "6.4 Kinship \xA0 Docs" ],
    [ "6.5 KA - Miscellaneous", "6.5 Kinship\xA0Misc" ],
]);

const modifiedTables = [];
// const tableLegends = new Map([]);
const mythsAndTheirLegends = new Map([]);

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

const theadLabelsToDescriptors = new Map([
    // [ "thead text", "doModificationMap name"],
    ["checkbox", "checkbox"], [gbl.icons.checkmark, "checkbox"], ["Conf#", "confirmationNum"], ["Confirmation Number", "confirmationNum"], ["Created", "date"], ["Creator", "byName"], ["Created By", "byName"], ["DOB", "date"], ["DocBox", "docBox"],
    ["DocType", "docType"], ["Document Title", "docType"], ["Title", "docType"], ["EFC Document Flow", "efcDocumentFlow"], ["", "fileType"], [gbl.icons.file, "fileType"], ["Type", "fileType"], ["First Name", "clientName"], ["First", "clientName"], ["Form Name", "formName"],
    ["Int#", "integratedCase"], ["Integrated Case", "integratedCase"], ["Last Name", "clientName"], ["Last", "clientName"], ["Link", "link"], ["Name", "link"], ["MAXIS", "maxis"], ["MNsureID", "mnSureId"], ["Modified", "date"], ["Modified By", "byName"],
    ["nctUniqueID", "nctUniqueId"], ["Received", "date"], ["Date Received", "date"], ["P", "priority"], ["🚩", "priority"], ["Pend", "date"], ["Reviewed", "reviewedStatus"], ["🔍", "reviewedStatus"], ["Short Note", "shortNote"], ["Short Note/Next Step", "shortNote"],
    ["Status", "pendStatus"], ["Subscription End Date", "date"], ["Tags", "tags"], ["Taxonomy", "taxonomy"], ["uselessMenu", "uselessMenu"],
]);
const theLegendBegins = {
    determineNoTextThIndex(th) { return (th.className?.includes("ms-vh-selectAllIcon") || th.querySelector('input[type=checkbox]')) ? "checkbox" : "undef" },
    gettheadLabelsToDescriptorsValue(text) { return theadLabelsToDescriptors.get(text) ?? "undef" },
    observerHelper: { subs: "td", },
    theadMap(tableHeaderRow) {
        if (!tableHeaderRow) { return };
        tableHeaderRow.classList.add('tableHeaderRow')
        let tableHeaderRowChildren = Array.from(tableHeaderRow.children)
        return tableHeaderRowChildren.map(headerCell => {
            let headerCellText = headerCell.textContent.trim()
            let headerCellTitle = headerCell.querySelector('[title]')?.title
            if (headerCellTitle) { headerCell.title = headerCellTitle };
            if (!headerCellText) { return this.gettheadLabelsToDescriptorsValue( this.determineNoTextThIndex(headerCell) ) };
            let eleWithText = findDeepestElementWithText(headerCellText, headerCell)
            let nodeWithText = Array.from(eleWithText.childNodes).find(ele => ele.nodeName === "#text")
            nodeWithText.nodeValue = nodeWithText.nodeValue.replace(headerCellText, theadSwaps.get(headerCellText)?.textContent ?? headerCellText)
            return this.gettheadLabelsToDescriptorsValue(headerCellText);
        });
    },
};

function thePantheon() { // locates and maps table header rows // adds table and map to mythsAndTheirLegends // calls theColluseum on each table found //
    Array.from(mainBody.querySelectorAll('.ms-listviewtable .ms-viewheadertr'), tableHeaderRow => {
        let tableMyth = tableHeaderRow.closest('table') // maybe this should be td instead of table // <--------------------------------------------------------------------- left off here //
        if (mythsAndTheirLegends.get(tableMyth)) { return };
        if (!document.contains(tableMyth)) { verbose("table might not be connected?", tableMyth.parentElement) };
        // if (!tableMyth) { verbose("table might not be connected?", tableMyth.parentElement) };
        mythsAndTheirLegends.set(tableMyth, { mythicTale: theLegendBegins.theadMap( tableHeaderRow ) });
        theColluseum(tableMyth)
    });
};
thePantheon()

function theColluseum(tableMyth) {
    const observerHelper = ({ Subs: "td", CaseFile: "td", })[page.alias] // maybe they should all be td instead of table //
    const checkForTbodyCells = (mythicBook) => mythicBook.querySelector('tbody td:nth-child(2)'); // Some pages have multiple tables in each //
    const theWatcher = observerHelper ? tableMyth.closest(observerHelper) : tableMyth
    const leftTheRealm = (tableMyth) => !document.contains(tableMyth)
    // const leftTheRealm = (tableMyth) => !tableMyth.parentElement

    let mythicLegend = mythsAndTheirLegends.get(tableMyth)
    if ( checkForTbodyCells(tableMyth) ) {
        mythicLegend.hasCells = "Yes, yes it does"
    };
    const tableMonitorObserver = new MutationObserver(() => { theyAreWatching(tableMyth) });
    tableMonitorObserver.observe(theWatcher, { childList: true, subtree: true });
    function theyAreWatching(tableMyth) {
        if (leftTheRealm(tableMyth)) {
            tableMonitorObserver.disconnect();
            mythsAndTheirLegends.delete(tableMyth);
            thePantheon();
            verbose("left the realm:", tableMyth)
            return;
        };
        if ( checkForTbodyCells(tableMyth) ) {
            mythicLegend.hasCells = "Well, now it does"
            verbose("onchange", mythsAndTheirLegends)
        };
    };
    verbose("onload", mythsAndTheirLegends)
};

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

!function CSSRules() {
    const wonksScriptWideCSS = addCSSStyleSheet({
        globalCssVars: ":root { --associatedDocs: light-dark(#cde6f770, #add8e620); --splitNotes: light-dark(#2222224d, #efefef50); --tdBorderTop: light-dark(#808080cc, #808080cc); --expandoLiBorder: light-dark(#000000, #ffffff);",
        globalCssVars2: " --popupBG: light-dark(#f3f3f3, #212324); --text: light-dark(#222222, #efefef); --blueColor: light-dark(#0075c5, #036cb4);",
        caseWonksVersion: "#caseWonksVersion { cursor: pointer; height: 34px; margin: 1px; color: light-dark(#106EBE, #82caff); }",
        clickedCountCont: "#clickedCountCont { position: absolute; right: 15%; bottom: 1px; font-size: 10pt; color: light-dark(#222, #efefef) !important; }",
        associatedDocs: ".associatedDocs:not(.s4-itm-selected) { background-color: var(--associatedDocs) !important; }",
        tdBorderTop: ".tdBorderTop { & > td { border-top: 1px solid var(--tdBorderTop) !important; } }",
        pdfSelected: '.pdfSelected #Ribbon\\.Documents\\.NCT\\.Document\\.Delete-Large > span { position: relative; color: rgba(255, 0, 0); & span:has(img)::after { z-index: 5; content: ""; position: absolute; background-color: rgba(255, 0, 0, 0.35); pointer-events: none; width: 100%; height: 100%; } }', // red when PDF selected //
        miniPdfHeight: "body > div[style^='position: fixed; bottom: 20px; right: 20px;'] { height: " + (caseWonksDataSet.settings.miniPdfHeightPct ??= "50") + "vh !important; width: auto !important; }", // base is 30 or 33 //
        hidden: ".hidden { display: none !important; }",
        tableHeaderRow: ".tableHeaderRow { position: sticky; top: 0; background: var(--primaryBG); > :is(th, td) { border-bottom: 1px solid var(--borderOutline); } }",
        shortNote: ".shortNote { display: flex; gap: 4px; flex-wrap: wrap; word-break: normal;",
        shortNoteChildren: "span { flex: 0 1 auto; height: fit-content; word-break: break-word; }",
        splitNotesWorkerNote: ".splitNotes { outline: 1px solid var(--splitNotes); border-radius: 4px; padding: 0 2px; cursor: pointer; } & .workerNote { width: 100%; }}",
    });
    const wonksNavContainerCSS = addCSSStyleSheet({
        scope: "@scope (#wonksNavContainer) { :scope {",
        navContainer: "height: 33px; margin-block: 1px; padding-inline: 5px; display: flex; gap: 20px; align-items: center; position: fixed; left: 250px; z-index: 990;",
        homePageLink: "#homePageLink { font-size: 14px; color: light-dark(#106EBE, #82caff) !important; font-weight: 600; text-decoration: none; cursor: pointer; }",
        newTabField: "#newTabField { height: 25px; padding: 0 5px; #newTabFieldDiv { display: inline-block } }",
        divs: "div { margin-top: 1px; }",
        buttons: "button { height: 25px; padding: 0 10px; margin-left: 10px; min-width: unset; font-size: 10px; }",
        // inputButtonBorder: "input, button { border: 1px solid light-dark(#222, #a1a1a1) }",
        closure: "} }",
    });
    const snackBarCSS = addCSSStyleSheet({
        scope: "@scope (#snackBarDiv) { :scope {",
        main: "opacity: 0; background: var(--popupBG); color: var(--text); font-size: x-large; text-align: center; border: solid 2px var(--blueColor); border-radius: 6px; position: fixed; z-index: 25; width: max-content; padding: 2rem 5rem; left: 50%; right: 50%; translate: -50% 0; bottom: 30px; pointer-events: none;",
        spans: "span { position: relative; display: block; margin-bottom: 5px; text-align: left; } }",
        animation: "animation: show 2500ms 100ms cubic-bezier(0.38, 0.97, 0.56, 0.76) forwards;",
        keyframes: "@keyframes show { 0%, 100% { opacity: 0; transform: none; } 15%, 85% { opacity: 1; transform: none; } }",
        closure: "}",
    });
    const caseHistoryCSS = addCSSStyleSheet({
        scope: "@scope (#newTabFieldDiv) { :scope {",
        historyVars: "--focusHighlight: light-dark(rgba(27, 91, 142, .15), rgba(120, 190, 33, .3));",
        caseHistory: "#caseHistory { position: fixed; display: block; translate: -70%; z-index: 999; background: var(--popupBG); color: var(--text); border: 2px solid var(--blueColor); padding: 0px; line-height: 26px; min-width: 26em; text-wrap: nowrap;",
        dropDownHistory: "& > div { display: grid; grid-template-columns: 12ch 7fr 8ch; overflow: hidden; gap: 3ch; cursor: pointer; padding: 5px 11px; border: none; box-shadow: none !important; outline: none !important;",
        historyHighlight: "&.caseHistoryFocus { background: linear-gradient(to bottom, transparent 0, var(--focusHighlight) 35% 65%, transparent 100%); }",
        closure: "} } } }",
    });
    const toggleSliderCSS = addCSSStyleSheet({
        scope: "@scope (.toggle-slider) { :scope {",
        toggleSlider: "display: flex; gap: 10px; align-items: center; & > label.switch { font-size: 12px; }",
        switch: ".switch { position: relative; display: inline-block; width: 3.5em; height: 1.55em; margin: 0 !important; }",
        switchInput: ".switch input { opacity: 0; width: 0; height: 0; }",
        slider: ".slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #ccc; transition: .4s; }",
        sliderBefore: '.slider:before { position: absolute; content: ""; height: 1em; width: 1em; left: .35em; bottom: .2em; background-color: white; transition: .4s; }',
        sliderAlwaysColor: ".slider-always-color { gap: unset !important; .slider { background: var(--blueColor) !important; } }",
        inputChecked: "input:checked + .slider { background: var(--blueColor); }",
        inputFocus: "input:focus + .slider { box-shadow: 0 0 1px var(--blueColor); } input:checked + .slider:before { translate: 1.8em; }",
        sliderRound: ".slider.round { border-radius: 1em; border: 1px solid #eeeeee90; }",
        sliderRoundBefore: ".slider.round:before { border-radius: 50%; }",
        closure: "} }"
    });
    const sideNavCSS = addCSSStyleSheet({
        scopeStart: "@scope (#sideNavBox) { :scope {",
        sideNavRoot: "margin: 0 !important; position: sticky; display: block !important; top: 5px; flex: 0 1; height: fit-content;",
        sideNavMenuExpandoMainDetails: "#sideNavMenuExpandoDetails { display: flex; cursor: pointer;",
        sideNavMenuExpandoMainDetailsOpen: "&[open] { border-left: 0; height: fit-content; }",
        sideNavMenuExpandoMainSummary: "#sideNavMenuExpandoSummary { writing-mode: sideways-lr; padding-top: 150px; text-align: end; font-size: 12px; font-weight: 500; background: #70707070; min-height: 300px;",
        // sideNavMenuExpandoMainSummarySidewaysText: '&::after { content: "Navigation Links" } }',
        sideNavMenuExpandoMainClosure: "}",
        subStart: ".ms-core-sideNavBox-removeLeftMargin { margin-left: 2px !important;",
        subLinks: ".ms-core-listMenu-item { padding: 5px !important; }",
        subSummaryHover: "li.static:has(> .sideNavExpando):hover summary { background-color: light-dark(#cde6f780, #2f333590) !important; } }",
        // subLinkHover: "li.static:has(> a):hover { background-color: light-dark(#cde6f7, #344857) !important; }",
        subDetails: ".sideNavExpando { cursor: pointer; ",
        subDetailsLi: " & .ms-core-listMenu-item { border-left: 1px solid var(--expandoLiBorder) } }",
        // subDetailsLi: " & a { border-left: 1px solid var(--expandoLiBorder) } }",
        subDetailsClosed: '.sideNavExpando .expandoSummaryText::before { content: "+"; margin-right: 0.2rem; }',
        subDetailsOpen: '.sideNavExpando[open] .expandoSummaryText::before { content: "−"; }',
        subDetailsOpenBorderBottom: ".sideNavExpando[open] { border-bottom: 1px solid; }",
        subSummary: ".expandoSummaryText { display: flex; padding: 0 5px 5px 0; margin: 5px 0 0 2px; min-width: 110px; font-variant: all-small-caps; font-size: 14px; line-height: 14px; font-weight: 600; list-style: none; }",
        scopeClosure: "} }",
    });
    !function wonksHoverCSSEvents() {
        const wonksHoverCSS = addCSSStyleSheet()
        gbl.eles.caseWonksVersion?.addEventListener('mouseenter', () => { wonksHoverCSS.replaceSync('.wonks { outline: 1px solid red; }') });
        gbl.eles.caseWonksVersion?.addEventListener('mouseleave', () => { wonksHoverCSS.replaceSync('') });
        gbl.eles.caseWonksVersion?.addEventListener('click', () => { window.open("https://github.com/MECH2-at-Github/CaseWorks/", "_blank") });
    }();
}();
const caseFileCaseData = (() => { // used for case history and fixing page title // fse, mse correct //
    if (page.alias !== "CaseFile") { return };
    let caseIdNameEle = mainBody.querySelector('h1:not(#pageTitle)'), caseIdNameAncestor = caseIdNameEle.closest('[id^=MSOZoneCell_WebPart]')
    let splitCaseData = { caseNum: undefined, caseName: undefined };
    function getCaseFileDataDetails() {
        if (!caseIdNameEle) { return };
        if ( caseIdNameEle.textContent.includes("Client Detail Not Found In Repository For Case ") ) { return { caseNum: caseIdNameEle.textContent.split("Client Detail Not Found In Repository For Case ")[1], caseName: "Not Found or No Data" } }
        switch(editionCode) {
            case "fse": return caseIdNameEle.textContent.match(/(?<title>[A-Z ]+:) (?<caseNum>[0-9 ]+) (?<caseName>[A-Z'\-, ]+)/i).groups;
            case "mse": return caseIdNameEle.textContent.match(/(?<title>[A-Z ]+:) (?<caseName>[A-Z'\-, ]+) \((?<caseNum>[0-9]{8})\)/i).groups;
            case "cse": return;
            case "sse": return;
            default: return;
        };
    };
    Object.assign(splitCaseData, getCaseFileDataDetails())
    if (!splitCaseData.caseNum) { return splitCaseData };
    if (["fse", "mse", ].includes(editionCode)) {
        splitCaseData.caseNum = parseInt(splitCaseData.caseNum, 10)
        let caseIdNameEleReplacement = createNewEle('h1', { style: 'display: flex; gap: 10px;', classList: "wonks", title: "Left click: Copy Case Number.\nRight click: Open Document Discovery page." }),
            caseNumEle = createNewEle('div', { textContent: splitCaseData.caseNum }), caseNameEle = createNewEle('div', { textContent: splitCaseData.caseName })
        splitCaseData.caseName !== "Not Found&sol;No Data"
            ? caseIdNameEleReplacement.append( createNewEle('div', { textContent: splitCaseData.title }), caseNumEle, caseNameEle )
        : caseIdNameEleReplacement.append( createNewEle('div', { textContent: "Client Detail Not Found In Repository For Case " }), caseNumEle )
        caseIdNameEle.replaceWith( caseIdNameEleReplacement );

        caseIdNameAncestor?.addEventListener('click', clickEvent => { snackBar(splitCaseData.caseNum, "Copied!", true) });
        caseIdNameAncestor?.addEventListener('contextmenu', () => { window.open(openLinkFormatter("DocumentDiscovery", splitCaseData.caseNum), "_blank") } );
    };
    return splitCaseData;
})();
!function addCustomNavBar() {
    if (!ribbon) { return };
    mainBody.insertAdjacentElement( 'afterbegin', gbl.eles.navContainer )
    !function mainPageLink() {
        gbl.eles.navContainer.append( gbl.eles.homePageLink )
        gbl.eles.homePageLink?.addEventListener('click', () => { window.open(openLinkFormatter("HomePage"), "_self") });
        gbl.eles.homePageLink?.addEventListener('contextmenu', contextmenuEvent => { stopEvent(contextmenuEvent, "browser"); window.open(openLinkFormatter("HomePage"), "_blank"); });
    }();
    !function addVersion() { mainBody.querySelector('#RibbonContainer-TabRowRight').replaceChildren( gbl.eles.caseWonksVersion ) }();

//======================== Case_History | New_Tab_Case_Number_Field Section_Start ===================================//
    !function newTabFieldSetup() {
        gbl.eles.navContainer.appendChild(gbl.eles.newTabFieldDiv).append(gbl.eles.newTabField, gbl.eles.wonksCFButton, gbl.eles.wonksDDButton, gbl.eles.caseHistory)

        function removeHistoryFocusClasses() { Array.from(gbl.eles.caseHistory?.querySelectorAll('.caseHistoryFocus, .caseHistoryFocusKB'), ele => { ele.classList.remove('caseHistoryFocus', 'caseHistoryFocusKB') }); };
        function hideCaseHistory() { toggleVisible(gbl.eles.caseHistory, false); removeHistoryFocusClasses() };
        function pageOpenNTF(event, pageNameNTF) {
            stopEvent(event, "browser");
            let enterFromKB = event.key === 'Enter' ? gbl.eles.caseHistory?.querySelector('.caseHistoryFocusKB') : undefined
            if (enterFromKB) {
                gbl.eles.newTabField.value = Number(enterFromKB.id.split('history')[1])
                gbl.eles.newTabField.select()
                hideCaseHistory()
                return;
            };
            let validCaseNum = testCaseNumValidity(gbl.eles.newTabField.value)
            if (!validCaseNum) { return; }
            window.open(openLinkFormatter(pageNameNTF, validCaseNum), "_blank")
            gbl.eles.newTabField.value = ''
            hideCaseHistory()
            gbl.eles.newTabField.blur()
        };
        function caseHistoryChangeFocus(event) {
            let currentFocusedTarget = gbl.eles.caseHistory?.querySelector('.caseHistoryFocus') ?? undefined
            removeHistoryFocusClasses()
            let focusTarget = (() => {
                switch (event.key) {
                    case "ArrowDown": return !currentFocusedTarget ? gbl.eles.caseHistory?.children[0] : currentFocusedTarget === Array.from(gbl.eles.caseHistory?.children)?.at(-1) ? currentFocusedTarget : currentFocusedTarget.nextElementSibling;
                    case "ArrowUp": return !currentFocusedTarget ? Array.from(gbl.eles.caseHistory?.children)?.at(-1) : currentFocusedTarget === gbl.eles.caseHistory?.children[0] ? currentFocusedTarget : currentFocusedTarget.previousElementSibling;
                    default: return event.target.closest('div.caseHistoryEntry');
                };
            })();
            focusTarget?.classList.add(...(!!event.key ? ['caseHistoryFocus', 'caseHistoryFocusKB'] : ['caseHistoryFocus']))
        };
        !function caseHistoryDatalist() {
            if (iFramed || !(gbl.eles.newTabField instanceof HTMLElement)) { return };
            try {
                const caseHistory = sanitize.json(localStorage.getItem('MECH2.caseHistoryLS')) ?? []
                if (page.alias === "CaseFile") { addToCaseHistoryArray() }
                function addToCaseHistoryArray() {
                    if (!caseFileCaseData.caseNum) { return };
                    const caseIdValTest = (entry) => entry.caseIdValNumber === caseFileCaseData.caseNum, foundDuplicate = caseHistory.findIndex(caseIdValTest)
                    if (foundDuplicate > -1) { caseHistory.splice(foundDuplicate, 1) }
                    let timestamp = dateFuncs.formatDate(new Date(), "mmddhm", true), newHistoryEntry = { caseIdValNumber: caseFileCaseData.caseNum, caseName: caseFileCaseData.caseName, time: timestamp };
                    while (caseHistory.length > 9) { caseHistory.pop() }
                    caseHistory.unshift(newHistoryEntry)
                    localStorage.setItem('MECH2.caseHistoryLS', JSON.stringify(caseHistory));
                };
                caseHistory.map(
                    ({ caseIdValNumber, time, caseName } = {}) => {
                        let historyEntry = createNewEle('div', { id: 'history' + sanitize.number(caseIdValNumber), classList: "caseHistoryEntry" })
                        historyEntry
                            .append(
                            createNewEle('span', { textContent: sanitize.timeStamp(time) }),
                            createNewEle('span', { textContent: sanitize.string(caseName) }),
                            createNewEle('span', { textContent: sanitize.number(caseIdValNumber) })
                        )
                        return historyEntry
                    }
                ).forEach(ele => gbl.eles.caseHistory.appendChild(ele));
                let historyList = [...gbl.eles.caseHistory?.children]
                !function addEventListenerSection() {
                    gbl.eles.newTabField?.addEventListener('focus', focusEvent => {
                        filterHistory(focusEvent.target.value, undefined)
                        document?.addEventListener('click', hideHistoryClick)
                    });
                    gbl.eles.newTabField?.addEventListener('paste', pasteEvent => {
                        stopEvent(pasteEvent, "browser");
                        let pastedText = (pasteEvent.clipboardData || window.clipboardData).getData("text").trim()
                        if ( !testCaseNumValidity(pastedText) ) { return };
                        gbl.eles.newTabField.value = testCaseNumValidity(pastedText) ?? ""
                        filterHistory(gbl.eles.newTabField.value, undefined)
                    });
                    gbl.eles.newTabField?.addEventListener('input', inputEvent => { filterHistory(inputEvent.target.value, inputEvent.inputType) });
                    gbl.eles.caseHistory?.addEventListener('click', clickEvent => {
                        gbl.eles.newTabField.value = Number(clickEvent.target.closest('div.caseHistoryEntry').id.split('history')[1])
                        gbl.eles.newTabField.select()
                        hideCaseHistory()
                    });
                    gbl.eles.caseHistory?.addEventListener('mouseover', mouseoverEvent => {
                        if (mouseoverEvent.target.closest('div.caseHistoryEntry')?.classList?.contains('caseHistoryFocus')) { return };
                        caseHistoryChangeFocus(mouseoverEvent)
                    });
                    gbl.eles.newTabField?.addEventListener('keydown', keydownEvent => {
                        stopEvent(keydownEvent, "self")
                        if ( (/(?:[0-9 ]|ArrowLeft|ArrowRight|Backspace|Delete|Home|End|Tab)/).test(keydownEvent.key) || ( keydownEvent.ctrlKey && ['v', 'a', 'x', 'c', 'z'].includes(keydownEvent.key) ) ) { return }; // valid keys, don't do anything //
                        switch (keydownEvent.key) {
                            case 'Enter': pageOpenNTF(keydownEvent, "CaseFile"); break; // TODO: or settings.defaultPageOnEnter //
                            case 'Escape': hideCaseHistory(); gbl.eles.newTabField.blur(); break;
                            case 'ArrowUp':
                            case 'ArrowDown': caseHistoryChangeFocus(keydownEvent); break;
                            default: break;
                        };
                        stopEvent(keydownEvent, "browser");
                    });
                    gbl.eles.wonksCFButton?.addEventListener('click', clickEvent => pageOpenNTF(clickEvent, "CaseFile"));
                    gbl.eles.wonksDDButton?.addEventListener('click', clickEvent => pageOpenNTF(clickEvent, "DocumentDiscovery"));
                }();
                function filterHistory(inputValue, inputType) {
                    if (!inputValue) {
                        showElement(historyList, true)
                        if (inputType && inputType === 'deleteByCut') {
                            hideCaseHistory()
                            gbl.eles.newTabField.blur();
                            return;
                        };
                        toggleVisible(gbl.eles.caseHistory, true)
                        return;
                    };
                    let inputMatch = historyList.filter( ele => ele.id.includes(inputValue) )
                    if (inputMatch.length) {
                        toggleVisible(gbl.eles.caseHistory, true)
                        historyList.forEach(ele => inputMatch.includes(ele) ? showElement(ele, true) : showElement(ele, false) )
                    } else { hideCaseHistory() };
                };
                function hideHistoryClick(clickEvent) {
                    if ( (gbl.eles.newTabFieldDiv).contains(clickEvent.target) ) { return };
                    hideHistoryRemoveEvent()
                };
                function hideHistoryRemoveEvent() {
                    hideCaseHistory()
                    document.removeEventListener('click', hideHistoryClick)
                };
            } catch (err) { console.trace(err) };
        }();
    }(); //======================== Case_History | New_Tab_Case_Number_Field Section_End ===================================//
}();
if (["nctcentralstlouis.caseworkscloud.com"].includes(location.hostname)) { return }; // Primarily for the taxonomy page //

!function globalEvents() {
    !function pdfPreview() {
        const fsPdfViewerLocator = () => {
            let fsPDF = { ele: document.querySelector('body > div[style^="position: fixed; top: 0px; left: 0px; width: 100%; height: 100%;"]'), pageUp: undefined, pageDown: undefined, escape: undefined };
            if (!fsPDF.ele) { return fsPDF };
            ({ 0: fsPDF.escape, 1: fsPDF.pageUp, 2: fsPDF.pageDown} = fsPDF.ele.querySelectorAll('button'));
            fsPDF.canvas = fsPDF.ele.querySelector('canvas');
            return fsPDF
        };
        !function psPdfCloser() {
            mainBody?.addEventListener('keydown', keydownEvent => {
                if (keydownEvent.key !== "Escape") { return };
                let psPdfPreview = document.querySelector('body > div[style^="position: fixed; bottom: 20px; right: 20px;"]')
                if (psPdfPreview) {
                    psPdfPreview?.querySelector('div:has(img)')?.click()
                    return;
                };
            });
        }();
        !function fsPdf() {
            let fsPdfFound = 0;
            const fsPdfObserver = new MutationObserver(() => {
                let fsPdfViewer = fsPdfViewerLocator()
                if (!fsPdfViewer.ele) { if (fsPdfFound) { mainBody.removeEventListener('keydown', fsPdfKeys) }; return };
                fsPdfFound = 1;
                let fsPdfScrollTime = Date.now()
                fsPdfViewer.canvas?.addEventListener('wheel', fsPdfScroll);
                mainBody?.addEventListener('keydown', fsPdfKeys)
                function fsPdfKeys(keydownEvent) {
                    switch(keydownEvent.key) { // home and end don't work - can change number but events won't fire the page change (tried doInput, doBlur, etc.) //
                        case "Escape": stopEvent(keydownEvent, "bubble"); fsPdfViewer?.escape?.click(); break;
                        case "PageUp":
                        case "ArrowUp": stopEvent(keydownEvent, "all"); fsPdfViewer?.pageUp?.click(); break;
                        // case "ArrowUp": stopEvent(keydownEvent, "bubble", "browser"); fsPdfViewer?.pageUp?.click(); break;
                        case "PageDown":
                        case "ArrowDown": stopEvent(keydownEvent, "all"); fsPdfViewer?.pageDown?.click(); break;
                        // case "ArrowDown": stopEvent(keydownEvent, "bubble", "browser"); fsPdfViewer?.pageDown?.click(); break;
                        default: break;
                    };
                };
                function fsPdfScroll(wheelEvent) {
                    stopEvent(wheelEvent, "all")
                    let fsPdfScrollTimeNew = Date.now()
                    if (fsPdfScrollTimeNew - fsPdfScrollTime < 150) { return };
                    fsPdfScrollTime = fsPdfScrollTimeNew
                    if (wheelEvent.deltaY > 0) { fsPdfViewer?.pageDown?.click() }
                    else if (wheelEvent.deltaY < 0) { fsPdfViewer?.pageUp?.click(); };
                };
            });
            fsPdfObserver.observe(mainBody, { childList: true });
        }();
    }();
}();

!function sideNavRearrange() {
    if (!gbl.sideNav.menu) { return };
    let sideNavStartsClosed = ["DocDisc", "CaseFile"].includes(page.alias)
    !function sideNavIntoExpando() {
        mainBody.querySelector('#sideNavBox')?.append( createExpandoContainer({ textContent: "Navigation Links", id: "sideNavMenuExpando", open: (!sideNavStartsClosed ? "true" : ""), childList: [ mainBody.querySelector('#DeltaPlaceHolderLeftNavBar') ] }) )
    }();
    !function collapseIntoExpandos() { // "Join Leave Team DocBox", "Admin" //
        Array.from(gbl.sideNav.menu.querySelectorAll('li:not(:has(>a, >details))'), ele => {
            let eleSpan = ele.querySelector('span'), eleText = eleSpan.querySelector('.menu-item-text').textContent
            let expandoEle = createExpandoContainer({ textContent: eleText, detailsClassList: "sideNavExpando", summaryClassList: "expandoSummaryText wonks", childList: [ele.querySelector('ul')] })
            gbl.sideNav.expandos[eleText.replaceAll(" ", "")] = expandoEle // adding to the gbl object //
            eleSpan.replaceWith(expandoEle)
        });
    }();
    !function addAllDocsLink() {
        if (!caseWonksDataSet.data.userName || caseWonksDataSet.settings.allDocs === 0) { return };
            addSideNavLink("/Document%20Processing%20Center/Forms/AllItems.aspx?RootFolder=%2FDocument%20Processing%20Center%2F" + caseWonksDataSet.data.userName, "All My Docs", gbl.sideNav.hrefs.docProcessCenter)
    }();
    !function moveScanLinksToExpando() {
        let caseWorksScanExpando = createExpandoContainer({ textContent: "Import/Scan", detailsClassList: "sideNavExpando", open: (caseWonksDataSet.settings?.startScanNavExpanded ?? true), summaryClassList: "expandoSummaryText wonks",
                                                           childList: [...Array.from(gbl.sideNav.menu.querySelectorAll('[href^="/_layouts/15/NCT.Scan/Scan.aspx?Source"]'), ele => ele.closest('li') )] });
        gbl.sideNav.expandos?.JoinLeaveTeamDocBox?.parentElement.insertAdjacentElement('beforebegin', ...arrangeElements([ createNewEle('li', { classList: "static", }), [caseWorksScanExpando] ]));
    }();
    !function moveSubLinksToExpando() {
        let subsLink = locateByHref(gbl.sideNav.hrefs.subsLink, gbl.sideNav.menu)?.closest('li')
        if (!subsLink) { return };
        let caseWorksSubExpando = createExpandoContainer({ textContent: "Subscriptions", detailsClassList: "sideNavExpando", open: (caseWonksDataSet.settings?.startSubNavExpanded ?? true), summaryClassList: "expandoSummaryText wonks", childList: [subsLink] })
        gbl.sideNav.expandos?.JoinLeaveTeamDocBox?.parentElement.insertAdjacentElement('beforebegin', ...arrangeElements([ createNewEle('li', { classList: "static", }), [caseWorksSubExpando] ]))
        addSideNavLink("/Lists/Subscription/Subscriptions.aspx#InplviewHasha58096de-cccd-44dd-9312-4b41ef7cdffc=FilterField1%3DDocBox-FilterValue1%3D" + caseWonksDataSet?.data?.userName, "Manage My Subs", gbl.sideNav.hrefs.subsLink)
    }();
    !function moveCaseWorksLinksToExpando() {
        let caseWorksLinksExpando = createExpandoContainer({ textContent: "CaseWorks Links", detailsClassList: "sideNavExpando", summaryClassList: "expandoSummaryText wonks",
                                                            childList: [...Array.from(gbl.sideNav.menu.querySelectorAll('[href^="https://nct1170.zendesk.com"]'), ele => ele.closest('li') )] })
        gbl.sideNav.menu.append(...arrangeElements( [ createNewEle('li', { classList: "static", }), [caseWorksLinksExpando] ]) )
    }();
    Array.from(gbl.sideNav.menu.querySelectorAll('a'), ele => { ele.target = "_blank" });
}();

const popupWindow = {
    iterationCount: 0,
    popupEles: { popupTLO: undefined, popupIframe: undefined, popupIframeContainer: undefined, popupRootNode: undefined, titleSpanFirstWordLowerCase: undefined, },
    watchForWindow() {
        verbose("watchForWindow: watching for new popup windows")
        let popupEles = this.popupEles
        popupEles.popupTLO = Array.from(mainBody.children).find(ele => ele.className.includes("ms-dlgContent"))
        const watchForPopupObserver = new MutationObserver(() => {
            popupEles.popupTLO ??= Array.from(mainBody.children).find(ele => ele.className.includes("ms-dlgContent"))
            if (!popupEles.popupTLO) { return };
            verbose("watchForWindow: popupTLO found")
            this.watchWindow()
            watchForPopupObserver.disconnect()
        });
        watchForPopupObserver.observe(mainBody, { childList: true, });
    },
    watchWindow() {
        let popupEles = this.popupEles
        const popupObserver = new MutationObserver(() => {
            if (!this.watchWindowFunc()) { return };
            popupObserver.disconnect()
        });
        if (!this.watchWindowFunc()) { popupObserver.observe(popupEles.popupTLO, { childList: true, subtree: true }); };
    },
    watchWindowFunc() {
        let popupEles = this.popupEles
        popupEles.titleSpanFirstWordLowerCase = popupEles.popupTLO.querySelector('div.ms-dlgTitle h1#dialogTitleSpan')?.textContent?.split(" ")[0].trim().toLowerCase()
        if (popupEles.titleSpanFirstWordLowerCase === "working") { popupEles.titleSpanFirstWordLowerCase = undefined; return 0 };
        popupEles.popupRootNode = popupEles.popupTLO.querySelector('.ms-dlgFrameContainer')?.querySelector('iframe')?.contentDocument // #document
        // popupEles.popupRootNode.querySelector('head').append( createNewEle('style', { textContent: gbl.popup.css }) ); // popupCSS
        popupEles.popupTLO.focus()
        if (popupEles.popupRootNode) {
            popupEles.popupIframeHTML = popupEles.popupRootNode.documentElement // html level //
            popupEles.popupIframeContainer = popupEles.popupTLO.querySelector('.ms-dlgFrameContainer')
            popupEles.popupIframe = popupEles.popupIframeContainer.querySelector('iframe')
            popupEles.popupDocBox = popupEles.popupRootNode.querySelector('select:is([title="DocBox"], [title="DocBox Required Field"])')
            popupEles.popupMaxis = popupEles.popupRootNode.querySelector('input:is([title="MAXIS"], [title="MAXIS Required Field"])')
            popupEles.popupTitleField = popupEles.popupRootNode.querySelector('input:is([title="Title Required Field"], [title="DocType Required Field"])')
            popupEles.s4workspace = popupEles.popupRootNode.querySelector('#s4-workspace')
        };
        this.popupWindowCategory()
        this.watchForWindowRemoval()
        return 1;
    },
    watchForWindowRemoval() {
        let popupEles = this.popupEles
        verbose("watchForWindowRemoval: watching for window removals")
        const removalObserver = new MutationObserver(() => { if ( this.doWindowRemovalCheck() ) { removalObserver.disconnect() }; });
        removalObserver.observe(mainBody, { childList: true, });
        removalObserver.observe(popupEles.popupIframeContainer, { childList: true, });
        if ( this.doWindowRemovalCheck() ) { removalObserver.disconnect(); return };
    },
    doWindowRemovalCheck() {
        if (mainBody.contains(this.popupEles.popupIframe)) { return 0 };
        // if (mainBody.contains(this.popupEles.popupIframe) && this.popupEles.popupRootNode.documentURI !== "about:blank") { return 0 };
        if (!this.popupEles.popupTLO || !this.popupEles.popupTLO.isConnected) {
        // if (!this.popupEles.popupTLO || !this.popupEles.popupTLO.isConnected || this.popupEles.popupRootNode.documentURI === "about:blank") {
            verbose("watchForWindowRemoval: popupTLO removed");
            this.resetBaseValues(true)
            this.watchForWindow()
            mainBody.querySelector('.ms-contextmenu-overlay')?.remove()
        // } else if (this.popupEles.popupRootNode.documentURI === "about:blank") {
        //     verbose("watchForWindowRemoval: popupRootNode.documentURI = 'about:blank'. Returning to watchWindow");
        //     if (this.iterationCount++ >= 2) { return 0 }
        //     this.resetBaseValues()
        //     this.watchWindow()
        } else {
            verbose("watchForWindowRemoval: popupRootNode removed. Returning to watchWindow");
            if (this.iterationCount++ >= 2) { return 0 }
            this.resetBaseValues()
            this.watchWindow()
        };
        return 1;
    },
    resetBaseValues(allValues) {
        let popupEles = this.popupEles
        if (allValues) { Object.keys(popupEles).forEach(key => { this.popupEles[key] = undefined }) }
        else { Object.keys(popupEles).forEach(key => { if (key === "popupTLO") { return }; this.popupEles[key] = undefined }) }
    },
    popupWindowCategory() {
        verbose("popupWindowCategory: " + this.popupEles.titleSpanFirstWordLowerCase)
        switch(this.popupEles.titleSpanFirstWordLowerCase) {
            case "connect": this.connectYourSMI(); break;
            case "document": this.editProperties(); break;
            case "edit": this.editMultipleDocs(); break;
            case "fse": this.removePending(); break;
            case "set": this.setPending(); break;
            case "subscription": this.subscriptionWindow(); break;
            case "version": break;
            default: break;
        };
    },
    removePending() { doClick(this.popupEles.popupRootNode.querySelector('.ms-formtable')?.querySelector('[title="Pending Status"]')?.parentElement.querySelector('input')) }, // sets pending to false //
    editMultipleDocs() { Array.from(this.popupEles.popupRootNode.querySelectorAll('#trSaveCancel, #trSaveCancel > td[style]'), ele => ele.removeAttribute('style') ); },
    editProperties() {
        let popupEles = this.popupEles
        // popupEles.popupRootNode.querySelector('head').append( createNewEle('style', { textContent: "tr > div.wonks { height: 29px; line-height: 29px; } .ms-metadata { display: none !important; } #s4-workspace { overflow-y: scroll; }" }) );
        // popupEles.popupIframeContainer.append(createNewEle('style', { textContent: "@scope { iframe { height: " + popupEles.popupIframeHTML.offsetHeight + "px !important; max-height: 93vh; } }" }))
        popupEles.editFileToEFC = popupEles.popupRootNode.querySelector('select[title="File to EFC"]')
        popupEles.editReviewed = popupEles.popupRootNode.querySelector('select[title="Reviewed"]')
        popupEles.editP = popupEles.popupRootNode.querySelector('input[title="P"]')
        popupEles.editDropDown = popupEles.popupRootNode.querySelector('#ui-id-2') // doc type drop down, only visible when changing doc type //
        // if (!popupEles.editP) { // View Properties has the same title //
        //     popupEles.URL = popupEles.popupRootNode.querySelector('#SPFieldURL > a')
        //     if (!popupEles.URL) { return };
        //     popupEles.URL.textContent = decodeURIComponent(popupEles.URL.textContent)
        //     return;
        // };
        !function changeInputsToRadios() {
            let radioEles = {
                editP: { ele: popupEles.editP, name: "Priority", textContent: "Priority " + gbl.icons.priority },
                editFileToEFC: { ele: popupEles.editFileToEFC, name: "FileToEFC", textContent: "File to EFC " + gbl.icons.fileToEFC },
                editReviewed: { ele: popupEles.editReviewed, name: "Reviewed", textContent: "Reviewed " + gbl.icons.reviewed },
            };
            Object.values(radioEles).forEach(({ele, textContent, name}) => {
                let tr = ele.closest('tr')
                if (!tr) { return };
                tr.querySelector('nobr').textContent = textContent;
                radioKilledTheOtherinputsStar(ele, name)
            })
        }();
        !function rearrangePendTable() {
            if ( !"00 - General Record - Financial Services".includes(popupEles.popupRootNode.querySelector('[title="Content Type"] option:checked').textContent) ) { return };
            popupEles.pendOwnDateSpan = popupEles.popupRootNode.querySelector('span[title="Pending Status: Specify your own value:"]')
            popupEles.pendOwnDateRadio = popupEles.pendOwnDateSpan?.querySelector('input')
            popupEles.pendOwnDateTextInput = popupEles.popupRootNode.querySelector('input[title="Pending Status: Specify your own value:"]')
            popupEles.pendOwnDateTextInput?.parentElement?.remove()
            popupEles.dateReceived = popupEles.popupRootNode.querySelector('input[title="Date Received"]')
            popupEles.pendingStatus = popupEles.popupRootNode.querySelector('select[title="Pending Status"]')
            popupEles.pendDate = popupEles.popupRootNode.querySelector('input[title="Pend Date"]')
            popupEles.shortNote = popupEles.popupRootNode.querySelector('[title="Short Note/Next Step"]')
            popupEles.pendOwnDateSpan?.append(popupEles.pendOwnDateTextInput)
            popupEles.pendOwnDateTextInput.style.marginLeft = "5px"
            popupEles.pendingStatus?.parentElement?.setAttribute("style", "border-bottom: 5px solid transparent !important;")
            popupEles.pend25days = createNewEle('button', { type: "button", textContent: "25 Days After Receipt", classList: "wonks wonks-button wonks-button-inline" });
            popupEles.pend25days?.addEventListener('click', pend25daysButton);
            popupEles.pendingStatus?.insertAdjacentElement('afterend', popupEles.pend25days)
        }();
        popupEles.popupIframeContainer.append(createNewEle('style', { textContent: "@scope { iframe { height: " + popupEles.popupIframeHTML.offsetHeight + "px !important; } }" }))
        function pend25daysButton() {
            if (!popupEles.dateReceived.value) { popupEles.dateReceived.select(); popupEles.dateReceived.style.outline = "1px solid red"; return }; // get fancier in future //
            popupEles.pendOwnDateRadio.click()
            popupEles.pendOwnDateTextInput.value = "25 Days After Receipt"
            popupEles.pendDate.value = dateFuncs.formatDate(dateFuncs.addDays(popupEles.dateReceived.value, 25), "mdyyyy")
            popupEles.shortNote.value = [popupEles.shortNote.value, "Processed. Denies: " + dateFuncs.formatDate(dateFuncs.addDays(popupEles.dateReceived.value, 30), "mdyy")].join(" ")
        };
        !function addSelfDocBoxButton() {
            if (!caseWonksDataSet.data.userName) { return };
            popupEles.popupDocBox.closest('tr').append( createNewEle('style', { textContent: "@scope { br { display: none; } }" }) );
            let epDocBoxButton = createNewEle('button', { type: "button", classList: "wonks wonks-button wonks-button-inline", textContent: "➔ " + caseWonksDataSet.data.userName, })
            popupEles.popupDocBox?.closest('td').append(epDocBoxButton)
            epDocBoxButton?.addEventListener('click', () => { popupEles.popupDocBox.value = caseWonksDataSet.data.userName })
        }();
        const popupDropDownObserver = new MutationObserver(() => { this.checkDocType() });
        popupDropDownObserver.observe(popupEles.editDropDown, { attributes: true, attributeFilter: ['style'] });
        this.checkDocType()
    },
    checkDocType() {
        let popupEles = this.popupEles
        if (!popupEles.popupTitleField) { return };
        if (["BULK", "MNB0"].includes( popupEles.popupTitleField.value.slice(0, 9).replace(/^\d\.\d\d? /, '').slice(0, 4) )) { popupEles.popupTitleField.setAttribute('style', "color: red !important;") }
        else { popupEles.popupTitleField.removeAttribute('style') };
        if (!popupEles.subAssistSaveButton?.isConnected && ["DHS3550"].includes(popupEles.popupTitleField.value.split(" ")[0])) {
            this.subAssistAddButtonsAndEvents(this.editPropertiesSubAssist)
        } else { popupEles.subAssistSaveButton?.remove() };
    },
    editPropertiesSubAssist(popupEles) {
        let epEles = {
            epFirstName: popupEles.popupRootNode.querySelector('[title="First Name"]'),
            epLastName: popupEles.popupRootNode.querySelector('[title="Last Name"]'),
        };
        popupEles.popupRootNode.querySelector('#PriorityYes')?.click()
        popupEles.shortNote.value = "sub'd"
        localStorage.setItem('CaseWonks.subAssist', JSON.stringify({ maxis: popupEles.popupMaxis.value, name: epEles.epFirstName.value + " " + epEles.epLastName.value, docBox: popupEles.popupDocBox.value }));
        let epSubParam = popupEles.popupDocBox.closest('tr').style.display === "none" ? "SortField%3DCreated-SortDir%3DDesc" : "FilterField1%3DDocBox-FilterValue1%3D" + popupEles.popupDocBox.value // can't use openLinkFormatter without adding another param to the function //
        window.open("/Lists/Subscription/Subscriptions.aspx#InplviewHasha58096de-cccd-44dd-9312-4b41ef7cdffc=" + epSubParam, "_blank")
    },
    connectYourSMI() {
        return; // something/everything is getting replaced during this event, and I can't figure out where/when to reset // relates to about:blank above //
        let popupEles = this.popupEles
        popupEles.popupIframe?.addEventListener('load', loadEvent => { verbose(loadEvent?.destination?.url)} )
        const smiObserver = new MutationObserver(() => {
            // let smiForm = popupEles.popupRootNode?.querySelector('form')
            // if (!smiForm) { return };
            let userNameField = popupEles.popupRootNode?.querySelector('#ctl00_PlaceHolderMain_txtSMIUsername')
            if (!userNameField) { return };
            userNameField?.select()
            smiObserver.disconnect()
        });
        smiObserver.observe(popupEles.popupIframeHTML.querySelector('body'), { childList: true, subtree: true });
        // verbose(popupEles.popupIframeHTML)
        // verbose(popupEles.popupRootNode)
    },
    subAssistAddButtonsAndEvents(subAssistFn) {
        let popupEles = this.popupEles
        let cancelButton = popupEles.popupRootNode.querySelector('[id$=toolBarTbl_RightRptControls_ctl01_ctl00_diidIOGoBack]'),
            saveButton = popupEles.popupRootNode.querySelector('[id$=toolBarTbl_RightRptControls_ctl00_ctl00_diidIOSaveItem]')
        let clearSubDataButton = createNewEle('button', { type: "Button", textContent: "Clear Sub Data", id: "clearSubData", classList: "wonks-button", style: "padding-inline: 5px;" })
        popupEles.subAssistSaveButton = createNewEle('button', { type: "Button", textContent: "Sub Assist", id: "subButton", classList: "wonks-button" });
        let buttonArray = [[saveButton, popupEles.subAssistSaveButton]]
        if (page.alias === "Subs") { buttonArray.push([cancelButton, clearSubDataButton]) };
        let addedButtons = Array.from(buttonArray, ([existingButton, newButton]=[]) => {
            existingButton.parentElement.style.paddingBottom = "7px"
            existingButton.closest('table').append(...arrangeElements([
                createNewEle('tr'),
                [createNewEle('td'),
                 [newButton
                 ]
                ],
            ]));
            newButton.addEventListener('click', doSubAssist)
        });
        saveButton.closest('.ms-formtoolbar').style.marginBottom = "0"
        Object.assign(saveButton.closest('.ms-webpartzone-cell'), { style: "margin-bottom: 15px; overflow-x: hidden;" })
        function doSubAssist(clickEvent) {
            switch(clickEvent.target) {
                case popupEles.subAssistSaveButton:
                    subAssistFn(popupEles);
                    break;
                case clearSubDataButton:
                    localStorage.removeItem('CaseWonks.subAssist')
                    Array.from([popupEles.popupMaxis, popupEles.popupDocBox, popupEles.popupTitleField ], ele => { ele.value = ""})
                    break;
                default: break;
            };
        };
    },
    subscriptionWindow() {
        let popupEles = this.popupEles
        popupEles.popupTitleField = popupEles.popupRootNode.querySelector('[title="Title Required Field"]')
        if (gbl.refVars.wonksSubAssistLS && window.location.hash.includes("DocBox-FilterValue") && !popupEles.popupTitleField.value) {
            this.subAssistAddButtonsAndEvents(this.subscriptionWindowSubAssist)
        } else { popupEles.popupTitleField?.focus() };
    },
    subscriptionWindowSubAssist(popupEles) {
        popupEles.popupMaxis.value = gbl.refVars.wonksSubAssistLS.maxis
        popupEles.popupDocBox.value = gbl.refVars.wonksSubAssistLS.docBox
        popupEles.popupTitleField.value = gbl.refVars.wonksSubAssistLS.name
    },
    setPending() {
        return;
    // #ctl00_PlaceHolderMain_rdlPendingStatus_4
    },
};
popupWindow.watchForWindow();
// 〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓
// //////////////////////////////////////////////////////////////////////////////// PAGE_SPECIFIC SECTION START \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\
!function pageSpecificChanges() {
    try {
        switch(page.alias) {
            // case "AllItems": { AllItems(); break; }
            case "CaseFile": { CaseFile(); break; }
            // case "DocBox": { DocBox(); break; }
            case "DocDisc": { DocDisc(); break; }
            // case "eSign": { eSign(); break; }
            case "HomePage": { HomePage(); break; }
            case "Scan": { Scan(); break; }
            case "Subs": { Subs(); break; }
            default: break;
        };
    } catch(err) { console.info(err) };
}();
function AllItems() {
    // countTotalDocsOnPage()
    //slider to hide pending?
};
function CaseFile() {
    if (!caseFileCaseData.caseNum) { return }; // also see caseFileCaseData for page changes relating to the title
    !function fixPageTitle() {
        document.querySelector('title').textContent = caseFileCaseData.caseName + " - " + caseFileCaseData.caseNum
    }();
    !function changeDpcTaxonomyLabels() {
        Array.from(document.querySelectorAll('td:has(>a[href="javascript:"])'), td => {
            let tdTextChild = td.childNodes?.[1], tdTaxText = tdTextChild?.textContent?.replace(":", "")?.trim(), taxSwapMatch = taxonomySwaps.get(tdTaxText)
            if (!taxSwapMatch) { return };
            tdTextChild.textContent = " : " + taxSwapMatch + " "
        });
    }();
    // document.querySelector('#TabHeads3')?.addEventListener('click', () => {
    //     modifyDocumentTables( document.querySelector('#NCT_CrossListView [summary="MNsure EFC"]') )
    // }); // need to figure out how to generify table header variable assignment //
};
function DocBox() {
    // countTotalDocsOnPage()
    //slider to hide pending?
};
function DocDisc() {
    !function fixPageTitle() {
        let searchCaseNum = window.location.search?.split(gbl.refVars.edition.docDiscSearch + "=")?.[1]?.split("&")[0]
        if (!searchCaseNum) { return };
        document.querySelector('title').textContent = searchCaseNum + " - Document Discovery"
    }();

};
function DocDiscNotifications() {
    const dpcH2 = document.querySelector('h2.ms-webpart-titleText:has(>a[href="/Document%20Processing%20Center"])')
    const fromCaseFile = document.referrer.includes("https://" + editionCode + countyCode + ".caseworkscloud.com/CWRF/Case%20File.aspx")

    let notificationCount = document.querySelectorAll('.hideNotifications').length, deletedCount = document.querySelectorAll('.hideDeleted').length
    if (notificationCount) { addNotificationSlider(); addSelectNotificationsButton(); };
    if (deletedCount) { addDeletedSlider(); };

    function addNotificationSlider() {
        gbl.eles.hideNotificationsSlider = createSlider({ textContent: "Hide Notifications", title: "Show or Hide 'Notification' rows.", checked: fromCaseFile, id: "hideNotificationsSliderCheck" })
        gbl.eles.hideNotificationsStyle = addCSSStyleSheet( fromCaseFile ? ".hideNotifications { display: none; }" : ".hideNotifications {}" )
        gbl.eles.hideNotificationsSlider.checkbox?.addEventListener('click', clickEvent => { toggleSliderVisibility(clickEvent.target.checked, "hideNotifications", gbl.eles.hideNotificationsStyle) });
        gbl.eles.navContainer?.append(gbl.eles.hideNotificationsSlider.container)
    };
    function addSelectNotificationsButton() {
        addCSSStyleSheet("h2 { display: flex; gap: 40px; align-items: center; padding: 0 3px !important; > a { border: none !important; } }")
        gbl.eles.selectNotifications = createNewEle('button', { type: "button", textContent: "Select Notifications", style: "color: light-dark(#222, #efefef); border-radius: 6px; padding: 5px 10px;", classList: "hideNotifications wonks" })
        dpcH2.append(gbl.eles.selectNotifications)
        gbl.eles.selectNotifications?.addEventListener('click', () => {
            document.querySelector('.s4-itm-selected') && doClick(document.querySelector('.s4-itm-selected'))
            Array.from( document.querySelectorAll('tr.hideNotifications:not(.s4-itm-selected, .hideDeleted)'), tr => doClick(tr.children[0]) )
        });
    };
    function addDeletedSlider() {
        gbl.eles.hideDeletedSlider = createSlider({ textContent: "Hide Deleted", title: "Show or Hide 'DeletedDPC' rows.", checked: "checked", id: "hideDeletedSliderCheck" })
        gbl.eles.hideDeletedStyle = addCSSStyleSheet(".hideDeleted { display: none; }")
        gbl.eles.hideDeletedSlider?.checkbox?.addEventListener('click', clickEvent => { toggleSliderVisibility(clickEvent.target.checked, "hideDeleted", gbl.eles.hideDeletedStyle) });
        gbl.eles.navContainer?.append(gbl.eles.hideDeletedSlider.container)
    };
};
function eSign() {
    // countTotalDocsOnPage()
};
function HomePage() {
    const homePageCSS = addCSSStyleSheet({
        rtestateField: ".ms-rtestate-field { br { display: none; } > div { max-width: 100%; width: auto !important; height: unset !important; padding: 3px 5px; } }",
        scopeStart: "@scope (#myLinksExpandoDetails) { :scope {",
        myLinksExpandoDetails: "display: flex; cursor: pointer;",
        myLinksExpandoDetailsOpen: "&[open] { border-right: 0; height: fit-content;",
        myLinksExpandoDetailsOpenSummary: "summary { margin-left: 5px; } }",
        myLinksExpandoSummary: "#myLinksExpandoSummary { order: 1; writing-mode: sideways-rl; padding-top: 100px; text-align: start; font-size: 12px; font-weight: 500; background: #70707070; min-height: 150px;",
        myLinksExpandoDivs: "> div { order: 0; }",
        myLinksLinks: "a { cursor: pointer; }",
        scopeClosure: "} }",
    });
    !function shrinkMyLinks() {
        let myLinksHome = mainBody.querySelector('[summary="My Links"]')?.closest('.ms-webpart-zone')
        myLinksHome?.append( createExpandoContainer({ textContent: "My Links", id: "myLinksExpando", childList: Array.from(myLinksHome.querySelectorAll('.ms-fullWidth:has(a)')), }) )
    }();
    !function shrinkHomePageMessage() {
        const messageDiv = mainBody.querySelector('.ms-rtestate-field > div'); if (!messageDiv) { return };
        messageDiv.style.display = "table-row"
        Array.from(messageDiv.querySelectorAll('div > :is(strong, span, b)'), ele => {
            let eleWithText = findDeepestElementWithText("​", ele)
            if (!eleWithText) { return };
            let nodeWithText = Array.from(eleWithText.childNodes).find(ele => ele.nodeName === "#text")
            nodeWithText.nodeValue = nodeWithText.nodeValue.replace(/​/, "")
        });
    }();
    !function removeHiddenDocBoxes() {
        Array.from(mainBody.querySelectorAll('.ms-webpart-zone.ms-fullWidth .ms-webpart-cell-vertical-inline-table:has(.ms-rtestate-field):not(:has(strong, style, b, span))'), div => { div.style.display = "none" });
    }();
    !async function setUserName() {
        let userName
        Array.from(mainBody.querySelector('form').childNodes).filter(node => node.nodeName === "SCRIPT").forEach(script => {
            if (userName) { return };
            userName = script.textContent?.match(/(?:"URL": "\\u002fDocument Processing Center\\u002f|"DocBox": ")(\w+)",/)?.[1]
            caseWonksDataSet.updateInfo("data", "userName", userName);
        });
    }();
};
function Scan() {
    const scanEles = {
        newEles: {
            docBoxSelfButton: createNewEle('button', { type: "button", classList: "wonks wonks-button", textContent: "➔ " + caseWonksDataSet.data.userName, }),
            docBoxSelfButtonStyle: createNewEle('style', { textContent: "@scope { br { display: none; } button { display: inline-block; margin-left: 5px; vertical-align: bottom; } }" }),
        },
        existing: {
            docType: { ele: document.getElementById("ctl00_PlaceHolderMain_DocType_ctl00_TextField"), value: "", newVal: "", },
            docBox: { ele: document.getElementById("ctl00_PlaceHolderMain_DocBox_DropDownChoice"), name: "DocBox", },
            fileToEFC: { ele: document.getElementById("ctl00_PlaceHolderMain_File_x0020_to_x0020_EFC_DropDownChoice"), name: "FileToEFC", newVal: "Yes" },
            // shortNote: { ele: document.getElementById("ctl00_PlaceHolderMain_Short_x0020_Note_x002F_Next_x0020_Step_ctl00_TextField"), },
            priority: { ele: document.getElementById("ctl00_PlaceHolderMain_P_ctl00_BooleanField"), name: "Priority", },
            reviewed: { ele: document.getElementById("ctl00_PlaceHolderMain_Reviewed_DropDownChoice"), name: "Reviewed", },
        },
    };
    scanEles.existing.fileToEFC.ele.closest('table').append(createNewEle('style', { textContent: "@scope { tr div :is(label, input[type=radio]) { height: 26px; line-height: 26px; } }" }))
    let radioConverts = [scanEles.existing.fileToEFC, scanEles.existing.priority, scanEles.existing.reviewed].forEach(({ele, name} = {}) => { radioKilledTheOtherinputsStar(ele, name) });
    scanEles.existing.docBox.ele?.closest('tr').append( scanEles.newEles.docBoxSelfButtonStyle )
    scanEles.newEles.docBoxSelfButton?.addEventListener('click', () => { scanEles.existing.docBox.ele.value = caseWonksDataSet.data.userName })
    scanEles.existing.docBox.ele?.closest('td').append(scanEles.newEles.docBoxSelfButton)
    !function iframeScanCSS() {
        const radTitleCellCSS = addCSSStyleSheet({
            titleCell: "body.Scan .nextChapterFieldsTable .nextChapterFieldsRow.radRow .titleCell { vertical-align: baseline !important; }",
        });
    }();
    function clickPriorityYesIfActionItemNote() {
            if (scanEles.existing.docType.ele.value === "Action Item Note") { doClick( mainBody.querySelector('#PriorityYes') ) };
    };
    !function autoPriorityForActionItemNotes() {
        clickPriorityYesIfActionItemNote()
        triggerEventOnValueAssigned(scanEles.existing.docType.ele)?.addEventListener('valueassigned', clickPriorityYesIfActionItemNote);
    }();
    // !function updateFieldsForCCAP() {
    //     scanEles.existing.docBox.ele?.addEventListener('change', checkAndUpdateFields)
    //     triggerEventOnValueAssigned(scanEles.existing.docBox.ele)?.addEventListener('valueassigned', checkAndUpdateFields) // doesn't trigger - might have event that prevents propagation? //
    //     // triggerEventOnValueAssigned(scanEles.existing.docBox.ele)?.addEventListener('valueassigned', ({ value: detail } = {}) => checkAndUpdateFields)
    // }();
    // function checkAndUpdateFields() {
    //     verbose('check and update fields'); return;
    //     if (scanEles.existing.docType.ele.value === scanEles.existing.docType.newVal) {
    //         if (caseWonksDataSet?.data.userName) { scanEles.existing.docBox.ele.value = caseWonksDataSet.data.userName };
    //         scanEles.existing.fileToEFC.ele.value = scanEles.existing.fileToEFC.newVal
    //         scanEles.existing.shortNote.ele.select()
    //     };
    // };
};
function Subs() {
    !async function compareSubLists() {
        let previouslySubmittedList = JSON.parse(sessionStorage.getItem('CaseWonks.subList')) ?? ""
        const compareOpenButton = createNewEle('button', { type: "button", textContent: "Compare", classList: "wonks-button" }),
              compareResetButton = createNewEle('button', { type: "button", textContent: "Reset", classList: "hidden wonks-button" }),
              hideButtonContainer = createNewEle('div', { style: "display: flex; gap: 5px; flex-direction: column; margin-top: 25px; width: 130px;", classList: "hidden wonks" }),
              hideMatchedButton = createNewEle('button', { type: "button", textContent: "Hide Matched", id: "hideMatched", style: "margin: 0;", classList: "wonks-button" }, { hiding: "no" }),
              hideMatchedStyle = createNewEle('style', { textContent: "@scope (#scriptWPQ1 table tbody) { :scope { .compareMatch, .newerEntry { display: none !important; } } } #hideMatched { color: red !important; } #hideWarning { display: block !important; }" }),
              hideUnmatchedButton = createNewEle('button', { type: "button", textContent: "Hide Unmatched", id: "hideUnmatched", style: "margin: 0;", classList: "wonks-button" }, { hiding: "no" }),
              hideUnmatchedStyle = createNewEle('style', { textContent: "@scope (#scriptWPQ1 table tbody) { :scope { .unmatched, .duplicateMatch { display: none !important; } } } #hideUnmatched { color: red !important; } #hideWarning { display: block !important; }" }),
              hideWarning = createNewEle('span', { textContent: "Don't drag-down while hiding rows.", id: "hideWarning", style: "font-style: italic; display: none;" }),
              compareDialog = createNewEle('dialog', { id: "compareDialog" }),
              compareTextarea = createNewEle('textarea', { id: "compareTextarea", value: previouslySubmittedList, placeholder: "1234567, 4567890, 7654321, ..." }),
              compareOkButton = createNewEle('button', { type: "button", textContent: "OK", classList: "wonks-button" }),
              compareCancelButton = createNewEle('button', { type: "button", textContent: "Cancel", classList: "wonks-button" }),
              compareContainer = createNewEle('div', { style: "margin: 70px 5px 0 25px; display: flex; flex-direction: column; gap: 10px;", classList: "hidden wonks" }),
              dupeCaseContainer = createNewEle('div', { textContent: "Duplicate List:" }), dupeCaseList = createNewEle('div', { style: "margin-left: 5px;"}),
              colorCoding = createNewEle('div', { textContent: "Color legend:"}),
              uniqueCases = createNewEle('div'), matchedCount = createNewEle('div'),
              compareMissingContainer = createNewEle('div', { textContent: "Missing Case Numbers:" }),
              compareMissingList = createNewEle('div', { style: "margin-left: 5px;"})

        gbl.eles.navContainer.append( ...arrangeElements( [createNewEle('div'), [ compareOpenButton, compareResetButton ], ]) );
        gbl.eles.navContainer.append(hideButtonContainer);
        addCSSStyleSheet({
            compareDialog: "@scope (#compareDialog) { :scope { dialog[open] { display: flex; flex-direction: column; gap: 10px; } textarea { width: 600px; height: 400px; } } }",
            matchSpecificity: "#DeltaPlaceHolderMain, .wonks {",
            newerEntry: ".newerEntry {&,& * { color: light-dark(#339f33, #76f776) !important; }}",
            compareMatch: ".compareMatch {&,& * { color: light-dark(#a36139, #ffa700) !important; }}",
            duplicateMatch: ".duplicateMatch {&,& * { color: light-dark(#ee0000, #ff2626) !important; }} }",
        });
        !function addElesToPage() {
            mainBody.querySelector('#contentBox')
                ?.append(...arrangeElements([
                createNewEle('style', { textContent: "   " }),
                compareDialog,
                [createNewEle('div', { textContent: "Paste list of cases, comma separated." }),
                 compareTextarea,
                 createNewEle('div', { style: "display: flex; gap: 10px; justify-content: center; margin-top: 15px;" }),
                 [compareOkButton,
                  compareCancelButton
                 ],
                ],
                compareContainer,
                [colorCoding,
                 [createNewEle('div', { style: "margin-left: 5px; font-weight: 550;" }),
                  [createNewEle('div', { classList: 'compareMatch', textContent: 'Case # Found' }),
                   createNewEle('div', { classList: 'duplicateMatch', textContent: 'Duplicate Entry' }),
                   createNewEle('div', { classList: 'newerEntry', textContent: 'Newer Entry' }),
                   createNewEle('div', { textContent: 'Not matched' })
                  ],
                 ],
                 dupeCaseContainer,
                 [dupeCaseList,
                 ],
                 uniqueCases,
                 matchedCount,
                 compareMissingContainer,
                 [compareMissingList,
                 ],
                 hideButtonContainer,
                 [hideMatchedButton,
                  hideUnmatchedButton,
                  hideWarning
                 ],
                ],
            ]) );
        }();
        let tableAncestor = await tableLocator('#scriptWPQ1', mainBody)
        const editLinkText = () => tableAncestor.querySelector('#Hero-WPQ1 .ms-heroCommandLink[title="Edit this list using Quick Edit mode."], #Hero-WPQ1 .ms-heroCommandLink[title="Stop editing and save changes."]')?.textContent?.slice(0, 4).toUpperCase()
        let editMode = editLinkText()
        let existingTableQuery = ['#spgridcontainer_WPQ1_leftpane_mainTable > tbody', '.ms-listviewtable > tbody', ]
        // let existingTableQuery = ['#spgridcontainer_WPQ1_leftpane_mainTable > tbody', 'table[summary] > tbody', ]
        let existingTable = await tableLocator(existingTableQuery, tableAncestor)
        !function subAssistCheck() {
            if (!gbl.refVars.wonksSubAssistLS) { return };
            let alreadySubbedNum
            Array.from(existingTable.querySelectorAll('tbody tr'), tr => { // locating case# on page, setting variable if found //
                if (alreadySubbedNum) { return };
                if (tr.children[4].textContent.trim() == gbl.refVars.wonksSubAssistLS.maxis) { alreadySubbedNum = gbl.refVars.wonksSubAssistLS.maxis; tr.classList.add(alreadySubbedNum) };
            });
            if (alreadySubbedNum) {
                let alreadySubbed = existingTable.getElementsByClassName(gbl.refVars.wonksSubAssistLS.maxis)?.[0]
                alreadySubbed?.scrollIntoView({ block: "center" })
                localStorage.removeItem('CaseWonks.subAssist')
                alreadySubbed.setAttribute('style', 'background-color: light-dark(#cde6f7, #344857);')
            } else {
                mainBody.querySelector('#idHomePageNewItem')?.click()
            };
        }();
        const rowMap = new Map()

        monitorForTableDestruction(existingTable, existingTableQuery, tableAncestor, ifTableDestroyed)
        function ifTableDestroyed(newTable) {
            existingTable = newTable
            editMode = editLinkText()
            if (!rowMap.size) { return }; // if not already done, don't auto run check //
            checkForDuplicateSubs(true)
        };
        function setVarsBasedOnEditMode(tr) {
            switch(editMode) {
                case "EDIT": return { caseIdNum: tr?.children[4]?.textContent?.trim(), entryDate: tr?.children[6]?.textContent?.split(" ")[0].trim() };
                case "STOP": return { caseIdNum: tr?.children[3]?.textContent?.trim(), entryDate: tr?.children[5]?.textContent?.split(" ")[0].trim() };
            };
        };

        async function checkForDuplicateSubs(followWithOkEvent) {
            dupeCaseList.replaceChildren()
            const caseListTrs = Array.from( existingTable?.querySelectorAll('tr:not(.ms-viewheadertr)') )
            rowMap.clear()
            caseListTrs.forEach(tr => {
                let caseIdNum = testCaseNumValidity(setVarsBasedOnEditMode(tr).caseIdNum)
                if (!caseIdNum) { return };
                if (rowMap.has(caseIdNum)) {
                    tr.classList.add('duplicateMatch')
                    dupeCaseList.append( createNewEle('div', { textContent: caseIdNum }) )
                    return;
                };
                rowMap.set(caseIdNum, tr)
            });
            uniqueCases.textContent = "Unique Count: " + rowMap.size
            showElement(compareContainer, true)
            showElement(hideButtonContainer, true)
            if (followWithOkEvent) { okEvent() };
        };
        function resetSubsTableClasses() { Array.from( existingTable.querySelectorAll('tr:is(.duplicateMatch, .compareMatch, .newerEntry, .unmatched)'), ele => ele.classList.remove('duplicateMatch', 'compareMatch', 'newerEntry', 'unmatched') ); };
        compareOpenButton?.addEventListener('click', () => {
            resetSubsTableClasses()
            compareDialog.showModal()
            checkForDuplicateSubs()
            showElement(compareResetButton, true)
        });
        compareResetButton?.addEventListener('click', () => {
            resetSubsTableClasses()
            compareMissingList.replaceChildren()
            dupeCaseList.replaceChildren();
            showElement(compareResetButton, false)
            showElement(compareContainer, false)
            showElement(hideButtonContainer, false)
            matchedCount.textContent = ""
            rowMap.clear()
        });
        compareTextarea?.addEventListener('keydown', keydownEvent => {
            switch(keydownEvent.key) {
                case "Enter": stopEvent(keydownEvent, "browser"); okEvent(); break;
                case "Escape": stopEvent(keydownEvent, "browser"); cancelEvent(); break;
            };
        })
        compareOkButton?.addEventListener('click', okEvent);
        compareCancelButton?.addEventListener('click', cancelEvent );
        hideButtonContainer?.addEventListener('click', ({ target: clickedButton } = {}) => {
            switch(clickedButton) {
                case hideMatchedButton: { hideMatched(); return; }
                case hideUnmatchedButton: { hideUnmatched(); return; }
                default: break;
            };
            function hideMatched() {
                if (hideUnmatchedButton.dataset.hiding === "yes") { hideUnmatchedStyle?.remove(); hideUnmatchedButton.dataset.hiding = "no" };
                if (hideMatchedButton.dataset.hiding === "no") { document.head.append(hideMatchedStyle); hideMatchedButton.dataset.hiding = "yes" }
                else { hideMatchedStyle?.remove(); hideMatchedButton.dataset.hiding = "no" };
            };
            function hideUnmatched() {
                if (hideMatchedButton.dataset.hiding === "yes") { hideMatchedStyle?.remove(); hideMatchedButton.dataset.hiding = "no" };
                if (hideUnmatchedButton.dataset.hiding === "no") { document.head.append(hideUnmatchedStyle); hideUnmatchedButton.dataset.hiding = "yes" }
                else { hideUnmatchedStyle?.remove(); hideUnmatchedButton.dataset.hiding = "no" };
            };
        });
        function updateMatchedStyles(caseNumberListHasValue) {
            switch (caseNumberListHasValue) {
                case true:
                    hideMatchedStyle.textContent = "@scope (#scriptWPQ1 table tbody) { :scope { .compareMatch, .newerEntry { display: none !important; } } } #hideMatched { color: red !important; } #hideWarning { display: block !important; }"
                    hideUnmatchedStyle.textContent = "@scope (#scriptWPQ1 table tbody) { :scope { .unmatched, .duplicateMatch { display: none !important; } } } #hideUnmatched { color: red !important; } #hideWarning { display: block !important; }"
                    break;
                case false:
                    hideMatchedStyle.textContent = "@scope (#scriptWPQ1 table tbody) { :scope { .duplicateMatch { display: none !important; } } } #hideMatched { color: red !important; } #hideWarning { display: block !important; }"
                    hideUnmatchedStyle.textContent = "@scope (#scriptWPQ1 table tbody) { :scope { .unmatched { display: none !important; } } } #hideUnmatched { color: red !important; } #hideWarning { display: block !important; }"
                    break;
            };
        };
        function okEvent() {
            if (!compareTextarea?.value) { cancelEvent(); return };
            updateMatchedStyles(true)
            compareTextarea.value = compareTextarea.value.trim().replace(/\n/g, '')
            if ( (/[^0-9, ]/).test(compareTextarea.value) ) { alert("List contains invalid characters. Only numbers, commas, and spaces allowed."); return };
            let missingCasesFromPasted = []
            let pastedCaseList = compareTextarea.value?.trim().split(/, ?/)?.filter(e => e)
            sessionStorage.setItem('CaseWonks.subList', JSON.stringify(pastedCaseList))
            pastedCaseList.forEach(caseNum => {
                let matchedRow = rowMap.get(caseNum)
                if (!matchedRow) {
                    missingCasesFromPasted.push(caseNum)
                    return;
                };
                matchedRow?.classList.add('compareMatch')
            });
            compareDialog.close()
            compareMissingList.replaceChildren()
            compareMissingList.append(...missingCasesFromPasted.map(caseNum => createNewEle('div', { textContent: caseNum + "," }) ))
            matchedCount.textContent = "Match Count: " + (pastedCaseList.length - missingCasesFromPasted.length) + '/' + pastedCaseList.length
            let todayUTC = dateFuncs.formatDate(dateFuncs.today, "utc")
            Array.from(existingTable.querySelectorAll('tr:not(.compareMatch, .duplicateMatch, .ms-viewheadertr)'), tr => {
                let entryDate = setVarsBasedOnEditMode(tr).entryDate
                if (dateFuncs.dateDiffInDays(entryDate, todayUTC, "abs") < 30) { tr.classList.add('newerEntry') }
                else { tr.classList.add('unmatched') };
            });
        };
        function cancelEvent() {
            Array.from(existingTable.querySelectorAll('tr:not(.compareMatch, .duplicateMatch, .ms-viewheadertr, .newerEntry)'), ele => ele.classList.add('unmatched') );
            updateMatchedStyles(false)
            compareDialog.close();
        };
    }();
};
// \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\ PAGE_SPECIFIC SECTION END /////////////////////////////////////////////////////////////////////////////////////////////
// 〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓

// 〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓
// ////////////////////////////////////////////////////////////////////////////// TABLE_FUNCTIONS SECTION START \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\
function foldableCodeStorageArea() {
// if (editionCode === "fse") {
// } else if (editionCode === "mse") {
// } else if (editionCode === "cse") {
// } else if (editionCode === "sse") {
// };
// editionCode === "fse" ? ''
// : editionCode === "mse" ? ''
// : editionCode === "cse" ? ''
// : editionCode === "sse" ? ''
// : ''
// let x = (() => {
//     switch(editionCode) {
//         case "fse": return;
//         case "mse": return;
//         case "cse": return;
//         case "sse": return;
//         default: return {};
//     }
// })();

};
const copySymbol = () => createNewEle('span', {
    textContent: gbl.icons.copySymbol, style: 'padding-left: 5px; cursor: pointer;',
    onclick: function(clickEvent) {
        stopEvent(clickEvent, "all");
        snackBar(clickEvent.target.previousElementSibling?.textContent, "Copied!", true);
        clickEvent.target.style.filter = 'invert(1)'; setTimeout(() => { clickEvent.target.style.filter = "unset"; }, 2000);
        let targetRow = clickEvent.target.closest('tr')
        if (!targetRow.className.includes("associatedDocs")) { targetRow.click() };
    },
});
async function mainTableVariables(tr) {
    let checkbox, title, name, uselessMenu, firstName, lastName, shortNote, docBoxOrCaseNum, docBox, createdDate, createdBy, receivedDate, taxonomy, modifiedDate, modifiedBy, birthDate, reviewed, intCase, mnsureId
    switch(editionCode) {
        case "fse":
            switch(page.alias) {
                case "HomePage": [ checkbox,,, title, name, uselessMenu, firstName, lastName, shortNote, docBoxOrCaseNum, taxonomy, createdDate, receivedDate, createdBy ] = tr.children; break;
                case "CaseFile": [,,, title, name, uselessMenu, firstName, lastName, shortNote,, taxonomy, createdDate, receivedDate, createdBy ] = tr.children; break;
                case "Pending":
                case "WorkingDocs":
                case "AllItems": [ checkbox,,, reviewed, title, name, uselessMenu, firstName, lastName, shortNote, docBoxOrCaseNum, taxonomy, createdDate, createdBy ] = tr.children; break;
                case "DocBox": [ checkbox,,, reviewed, title, name, uselessMenu, firstName, lastName, shortNote, docBoxOrCaseNum, taxonomy, createdDate, receivedDate, createdBy ] = tr.children; break;
                case "eSign": [ checkbox,,, title, name, uselessMenu, firstName, lastName,, shortNote, docBoxOrCaseNum, taxonomy,,, modifiedDate, modifiedBy ] = tr.children; break;
                case "AllDpcDocs": [ checkbox,,,, title, name, uselessMenu, firstName, lastName,, shortNote, docBoxOrCaseNum ] = tr.children; break;
                case "DocDisc": [ checkbox,, title, name,, firstName, lastName, docBox, shortNote, docBoxOrCaseNum,,, birthDate, taxonomy, createdDate, receivedDate ] = tr.children; break;
                case "Appeals": [ checkbox,, title, name,, firstName, lastName, shortNote, docBoxOrCaseNum,, createdDate ] = tr.children; break;
                case "Trash": [ checkbox,, title, name,, firstName, lastName, shortNote, docBoxOrCaseNum, createdDate, modifiedDate, modifiedBy ] = tr.children; break;
                case "RecentEFC":
                case "AllEFCNinetyDays": [ checkbox,, title, name,, firstName, lastName, shortNote, docBoxOrCaseNum, taxonomy, createdDate, receivedDate, createdBy, modifiedDate, modifiedBy ] = tr.children; break;
                case "Subs":
                    switch(mainBody.querySelector('#scriptWPQ1 #Hero-WPQ1 .ms-heroCommandLink[title="Edit this list using Quick Edit mode."], #Hero-WPQ1 .ms-heroCommandLink[title="Stop editing and save changes."]')?.textContent?.toUpperCase()) {
                        case "EDIT": [,,,,,, createdDate, modifiedDate, modifiedBy ] = tr.children; break;
                        case "STOP": [,,,,, createdDate, modifiedDate, modifiedBy ] = tr.children; break;
                    }; break;
                default: break;
            }; break;
        case "mse":
            switch(page.alias) {
                case "HomePage": [ checkbox,,, title, name, uselessMenu, firstName, lastName, shortNote, intCase, mnsureId, docBoxOrCaseNum, taxonomy, createdDate, receivedDate, createdBy ] = tr.children; break;
                case "CaseFile": [,,, title, name, uselessMenu, firstName, lastName, shortNote,,,, taxonomy, createdDate, receivedDate, createdBy ] = tr.children; break;
                case "Author":
                case "DocBox": [ checkbox,,, reviewed, title, name, uselessMenu, firstName, lastName, shortNote, intCase, taxonomy, createdDate, receivedDate, createdBy ] = tr.children; break;
                case "WorkingDocs": [ checkbox,,, reviewed, title, name, uselessMenu, firstName, lastName, shortNote, intCase, taxonomy, createdDate, createdBy ] = tr.children; break;
                case "AllItems": [ checkbox,,, reviewed, title, name, uselessMenu, firstName, lastName, shortNote, intCase, taxonomy, createdDate, createdBy, receivedDate ] = tr.children; break;
                case "eSign": [ checkbox,,, title, name, uselessMenu, firstName, lastName,, shortNote, intCase, taxonomy,,, modifiedDate, modifiedBy ] = tr.children; break;
                case "DocDisc": [ checkbox,, title, name,, firstName, lastName, docBox, shortNote, intCase, docBoxOrCaseNum,, taxonomy, createdDate, receivedDate ] = tr.children; break;
                case "DocDiscDPC": [ checkbox,, title, name,, firstName, lastName, docBox, shortNote, intCase, docBoxOrCaseNum, taxonomy, createdDate ] = tr.children; break;
                case "ViewbyDocSet": [ checkbox,,, title, name, uselessMenu, firstName, lastName, shortNote, intCase, taxonomy, createdDate, receivedDate, createdBy ] = tr.children; break;
                case "PendingStatus": [ checkbox,,, title, name, uselessMenu, firstName, lastName, shortNote, intCase, taxonomy, createdDate, createdBy, receivedDate ] = tr.children; break;
                case "RecentEFC":
                case "AllEFCNinetyDays": [ checkbox,, title, name,, firstName, lastName, shortNote, intCase, mnsureId, docBoxOrCaseNum, taxonomy, createdDate, receivedDate, createdBy, modifiedDate, modifiedBy ] = tr.children; break;
                default: break;
            }; break;
        case "cse":
            break;
        case "sse":
            break;
    };
    return { checkbox, title, name, uselessMenu, firstName, lastName, shortNote, docBoxOrCaseNum, docBox, createdDate, createdBy, receivedDate, taxonomy, modifiedDate, modifiedBy, birthDate, reviewed, intCase, mnsureId };
};
async function secondaryTableVariables(tr) {
    let checkbox, title, name, uselessMenu, firstName, lastName, shortNote, docBoxOrCaseNum, docBox, createdDate, createdBy, receivedDate, taxonomy, modifiedDate, modifiedBy, reviewed, intCase, mnsureId
    switch(editionCode) {
        case "fse":
            [ ,, title, name, uselessMenu, firstName, lastName, shortNote,, createdDate, receivedDate, modifiedDate ] = tr.children
            break;
        case "mse":
            [ ,, title, name, uselessMenu, firstName, lastName, shortNote,,,, createdDate, receivedDate, modifiedDate ] = tr.children
            break;
        case "cse":
            break;
        case "sse":
            break;
    };
    return { checkbox, title, name, uselessMenu, firstName, lastName, shortNote, docBoxOrCaseNum, docBox, createdDate, createdBy, receivedDate, taxonomy, modifiedDate, modifiedBy, reviewed, intCase, mnsureId };
};
async function modifyDocumentTables(tableBody) {
    let currentTbody = await waitForTableCells(tableBody)
    if (!currentTbody || modifiedTables.includes(currentTbody) ) { return };
    let tbodyTable = currentTbody.closest('table')
    if (!tbodyTable.className.includes('ms-listviewtable')) { verbose("table not .ms-listviewtable, primary", currentTbody); };
    if (["AllItems", "DocBox", "eSign", ].includes(page.alias)) { countTotalDocsOnPage() };
    modifiedTables.push(currentTbody)
    let legendOfTable = mythsAndTheirLegends.get(tbodyTable)
    // let legendOfTable = tableLegends.get(tbodyTable)
    if (!legendOfTable) {
        legendOfTable = theLegendBegins.theadMap(tbodyTable?.querySelector('.ms-listviewtable .ms-viewheadertr'))
        mythsAndTheirLegends.set(tbodyTable, { mythicTale: legendOfTable })
    };
    verbose(mythsAndTheirLegends)
    // legendOfTable.modified = "gone done them thar modifercayshuns"
    let sortedByCaseNum = tbodyTable?.querySelector('.ms-headerSortTitleLink:has(+span:not([style="display: none;"]))')?.textContent === "MAXIS" ?? false
    const tableBodyTrs = Array.from(currentTbody.querySelectorAll('tr'), tr => { // for await? // Array.fromAsync? //
        !async function fetchVarsThenDoModifications() {
            if (tr.querySelector('th')) { verbose("table header in tbody, primary", tr); return }; // because some table headers are in the table body // subscriptions (edit) //
            // if (tr.querySelector('th')) { return }; // because some table headers are in the table body //
            mainTableVariables(tr).then( ({ checkbox, title, name, uselessMenu, firstName, lastName, shortNote, docBoxOrCaseNum, docBox, createdDate, createdBy, receivedDate, taxonomy, modifiedDate, modifiedBy, reviewed, birthDate, intCase, mnsureId } = {}) => {
                if (["DocDisc"].includes(page.alias)) { addClassToDeletedRows(docBox, tr); addClassToNotificationRows(name, tr); };
                if (sortedByCaseNum) { gbl.refVars.lastCaseNum = groupByCaseNumIfSorted(gbl.refVars.lastCaseNum, docBoxOrCaseNum, tr) };
                doModifications({ currentTbody: currentTbody, checkbox, title, name, firstName, lastName, shortNote, docBox, createdDate, createdBy, receivedDate, taxonomy, modifiedDate, modifiedBy, reviewed, birthDate, docBoxOrCaseNum, intCase, mnsureId })
            });
        }();
    });
    if ("Subs" !== page.alias) { monitorForTableDestruction(currentTbody, 'tbody', gbl.refVars.primaryTableLoc) }; // subs has their own call //
    if ("DocDisc" === page.alias && !gbl.eles.hideDeletedSlider?.container) { DocDiscNotifications() };
};
async function modifyDocumentTablesSecondary(tableBody) {
    let currentTbody = await waitForTableCells(tableBody)
    gbl.refVars.currentTbody = await waitForTableCells(tableBody)
    if (!currentTbody || modifiedTables.includes(currentTbody) ) { return };
    if (!currentTbody.closest('table').className.includes('ms-listviewtable')) { verbose("table not .ms-listviewtable, secondary", currentTbody); };
    const tableBodyTrs = Array.from(currentTbody.querySelectorAll('tr'), tr => {
        !async function fetchVarsThenDoModifications() {
            if (tr.querySelector('th')) { verbose("th in tbody, secondary", tr); return }; // because some table headers are in the table body //
            secondaryTableVariables(tr).then(({ checkbox, title, name, uselessMenu, firstName, lastName, shortNote, docBoxOrCaseNum, docBox, createdDate, createdBy, receivedDate, taxonomy, modifiedDate, modifiedBy, reviewed, intCase, mnsureId } = {}) => {
                doModifications({ currentTbody, title, name, shortNote, createdDate, receivedDate, modifiedDate })
            });
        }();
    });
    modifiedTables.push(currentTbody)
};


function addClassToDeletedRows(docBox, tr) {
    if (!docBox || docBox?.textContent?.indexOf("DeletedDPC") !== 0) { return };
    tr.classList.add('hideDeleted')
};
function addClassToNotificationRows(name, tr) {
    if (tr.className.includes("hideDeleted") || !tr.querySelector('[src="/_layouts/15/images/DOCLINK.GIF"]')) { return };
    tr.classList.add('hideNotifications')
};
function groupByCaseNumIfSorted(lastCaseNum, docBoxOrCaseNumTd, tr) {
    if (!docBoxOrCaseNumTd) { return lastCaseNum };
    switch(lastCaseNum) {
        case "": { lastCaseNum = docBoxOrCaseNumTd?.textContent; break; }
        case docBoxOrCaseNumTd?.textContent: { break; }
        default: { tr.classList.add('tdBorderTop'); lastCaseNum = docBoxOrCaseNumTd?.textContent; break; }
    };
    return lastCaseNum
};
// \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\ TABLE_FUNCTIONS SECTION END /////////////////////////////////////////////////////////////////////////////////////////////
// 〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓

// 〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓
// //////////////////////////////////////////////////////////////////////////////////// MODIFICATIONS START \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\
function doModifications({ currentTbody, checkbox, title, name, firstName, lastName, shortNote, docBox, createdDate, createdBy, receivedDate, taxonomy, modifiedDate, modifiedBy, reviewed, birthDate, docBoxOrCaseNum, intCase, mnsureId, }={}) {
    modifyReviewed(reviewed)
    modifyDocType(title, shortNote)
    modifyShortNote(shortNote)
    modifyLink(name)
    switch(editionCode) {
        case "fse": { modifyCaseNum(currentTbody, docBoxOrCaseNum); break; }
        case "mse": { modifyCaseNum(currentTbody, intCase); break; }
        default: break;
    };
    modifyTaxonomy(taxonomy)
    let dateModifications = [createdDate, modifiedDate, receivedDate, birthDate].forEach(modifyDate);
    let systemNameModifications = [createdBy, modifiedBy].forEach(modifyCreatedModifiedBy)
    let clientNameModifications = [firstName, lastName].forEach(modifyClientName)
};

function modifyClientName(clientName) {
    if (!clientName || clientName.childElementCount) { return };
    clientName.textContent = nameFuncs.toTitleCase(clientName.textContent)
};
function modifyReviewed(reviewed) {
    if (!reviewed || !reviewed?.textContent) { return };
    reviewed.textContent = reviewed.textContent === "Yes" ? "✓" : "" // ✓ ✕ ☐ ☒ ☑
};
function modifyDocType(docType, shortNote) {
    if (!docType) { return };
    if (!docType?.textContent) { docType.textContent = "(blank doctype)"; return; }
    let originalTdText = docType.textContent
    let newTdText = docType.textContent
    if (modifyBadDocType(docType, shortNote)) { return };
    let matches = [...newTdText.matchAll(docTypeRegExp)].map(match => [ match[0], Object.entries(match.groups).filter(([key, val] = []) => val)?.[0]?.[0] ]);
    matches.forEach(([ patternMatch, group ] = []) => {
        let [ regExPattern, regExReplacement ] = docTypeSwaps[group]
        let regEx = docTypeSwaps[group][2]; if (!regEx) { regEx = new RegExp(regExPattern); docTypeSwaps[group].push(regEx) };
        newTdText = newTdText.replace(regEx, regExReplacement)
    });
    replaceChildrenWithSpan(docType, { title: docType.textContent, textContent: newTdText })
};
function modifyBadDocType(docType, shortNote) {
    if (docType.textContent?.includes('BULK SCAN') && shortNote.textContent?.includes('IM ')) {
        let bulkNotedocType = shortNote.textContent.replace(/ (-|incl) DHH?S ?[0-9]{4}\\w?/, "")
        replaceChildrenWithSpan(docType, { title: docType.textContent, textContent: bulkNotedocType })
        replaceChildrenWithSpan(shortNote, { title: shortNote.textContent, textContent: "bulk" })
        return 1
    } else if (docType.textContent?.includes('MNB00') && docType.textContent?.includes('Application')) {
        let { appType, remainingShortNote } = determineAppType(shortNote.textContent, docType.textContent)
        replaceChildrenWithSpan(docType, { title: docType.textContent, textContent: appType })
        replaceChildrenWithSpan(shortNote, { title: shortNote.textContent, textContent: remainingShortNote })
        return 1
    } else if (!shortNote?.textContent?.length) { return 0 };
};
function determineAppType(shortNoteText, titleText) {
    let mnbNumbIdx = titleText.indexOf('MNB00'), mnbNumb = titleText.slice(mnbNumbIdx, mnbNumbIdx+6);
    if (shortNoteText?.includes("CCAP")) { return { appType: "CCAP App. (" + mnbNumb + ")", remainingShortNote: "CCAP " + shortNoteText.replace(/[A-Z0-9_]+_(?:CAF|CCAP)_?/, '') } }
    else if (shortNoteText?.includes("CAF")) { return { appType: "CAF (" + mnbNumb + ")", remainingShortNote: "CAF " + shortNoteText.replace(/[A-Z0-9_]+_(?:CAF|CCAP)_?/, '') } }
    else { return { appType: "??? (" + mnbNumb + ")", remainingShortNote: shortNoteText } };
};
function modifyShortNote(shortNote) {
    if (!shortNote || !shortNote?.textContent || shortNote?.textContent === "bulk") { return };
    let originalTdText = shortNote.textContent
    let newTdText = shortNote.textContent.replace(/\s{3,}/g, ' ') // replace 3+ spaces with em-space //
    let matches = [...newTdText.matchAll(shortNoteRegExp)].map(match => [ match[0], Object.entries(match.groups).filter(([key, val] = []) => val)?.[0]?.[0] ])
    let matchesEles = matches.map(([ patternMatch, group ] = []) => {
        let [ regExPattern, regExReplacement, miniName, regEx=undefined ] = shortNoteSwaps[group]
        if (!regEx) { regEx = new RegExp(regExPattern); shortNoteSwaps[group].push(regEx) }; // building regex as needed //
        newTdText = newTdText.replace(regEx, "").trim()
        if (!miniName) { return };
        let miniNote = createNewEle('span', { textContent: miniName, title: patternMatch.replace(regEx, regExReplacement), classList: "splitNotes wonks" }, { altText: patternMatch })
        return miniNote;
    }).filter(e=>e);
    shortNote?.addEventListener('click', clickEvent => {
        let miniNote = clickEvent.target
        if (!miniNote.hasAttribute('data-alt-text')) { return };
        stopEvent(clickEvent, "bubble")
        let miniNoteText = miniNote.textContent, miniNoteData = miniNote.dataset.altText
        miniNote.textContent = miniNoteData; miniNote.dataset.altText = miniNoteText
    });
    shortNote?.addEventListener('contextmenu', contextmenuEvent => { if (contextmenuEvent.target.hasAttribute('data-alt-text')) { stopEvent(contextmenuEvent, "browser", "bubble"); snackBar(contextmenuEvent.target.textContent, "Copied") }; });
    if (newTdText.length) { matchesEles.unshift( createNewEle('span', { textContent: newTdText, classList: "workerNote" }) )};
    shortNote.replaceChildren(...matchesEles)
    shortNote.classList.add('shortNote')
};
function modifyLink(link) {
    if (!link || !link?.textContent) { return };
    let linkA = link.querySelector('a'), tdTableRow = link.closest('tr')
    linkA?.addEventListener('click', clickEvent => { // CaseFile refuses to activate ribbon on programmatic click // tried multiple solutions //
        if (!tdTableRow.className.match(/s4-itm-selected|associatedDocs/) && !["CaseFile"].includes(page.alias)) { doClick(tdTableRow) };
    });
    if (linkA.href.indexOf("Notification%20-%20Actio__") > -1 || ["txt", "jpg", "jpeg"].includes(linkA.href.slice(-5).split('.')[1] )) {
        return modifyLinkOpenInNewTab(link, linkA)
    };
    modifyLinkTextAndAddContextmenuEvent(linkA);
};
function modifyLinkOpenInNewTab(link, linkA) { // Action Item Notes, txt, or jpg //
    link.replaceChildren( createNewEle('a', { href: linkA.href, textContent: "(view_item)", classList: "ms-listlink ms-vb", target: "_blank" }) );
};
function modifyLinkTextAndAddContextmenuEvent(linkA) {
    let linkNewText = linkA?.textContent?.match(/^([A-Z]{1,3}[0-9]{3,4}[A-Z]?-? [A-Za-z0-9- ]+|NCTFP0\d [A-Za-z0-9- ]+|Portal\d00 General [A-Z][a-z]|RG3F01\d IM MNS R3 39|MAIL001 Mail Cover L|Merge For Mailing D|\d+ HC jobs)__(?<filenum>[0-9]{4,})_[0-9-]+/i)?.groups?.filenum
    linkA.textContent = "(" + (linkNewText ?? "view_item") + ")"
    linkA?.addEventListener('contextmenu', contextmenuEvent => {
        stopEvent(contextmenuEvent, "all")
        let psPdfPreview = document.querySelector('body > div[style^="position: fixed; bottom: 20px; right: 20px;"]')
        if (!psPdfPreview) { return };
        psPdfPreview.click()
    });
};
function modifyCaseNum(currentTbody, caseNumTd) {
    if (!caseNumTd) { return };
    let tdTableRow = caseNumTd.closest('tr')
    let caseNumStr = caseNumTd.textContent.trim()
    let highlightClass = caseNumStr ? caseNumStr.replace(" ", "") : "noHighlight"
    let validCaseNum = testCaseNumValidity(highlightClass)
    const docDiscSpecificCase = "DocDisc".includes(page.alias) && ["?InCase", "?MAXIS"].includes(window.location.search?.split("=")?.[0])
    let newLinkTd = createNewEle('td', { role: "gridcell", classList: "ms-cellstyle ms-vb2 ms-noWrap" })
    caseNumTd.replaceWith(newLinkTd)
    if (!validCaseNum) { // invalid case number -> don't make into a link //
        if (highlightClass && highlightClass !== "noHighlight") { verbWarn("modifyCaseNum: !validCaseNum", highlightClass) };
        newLinkTd.append( createNewEle('span', { textContent: caseNumTd.textContent, style: "color: red !important;" }) )
        return;
    };
    let newLinkA = createNewEle('a', { textContent: highlightClass, style: "cursor: pointer;" })
    newLinkTd.append(newLinkA, copySymbol())
    tdTableRow.classList.add(highlightClass)
    newLinkA?.addEventListener('click', clickEvent => { clickAndCopy(clickEvent); window.open(openLinkFormatter("CaseFile", validCaseNum), "_self") });
    newLinkA?.addEventListener('contextmenu', contextmenuEvent => {
        stopEvent(contextmenuEvent, "all")
        window.open(openLinkFormatter("CaseFile", validCaseNum), "_blank")
        clickAndCopy(contextmenuEvent);
    });
    if ("DocDisc".includes(page.alias)) { return };
    highlightEvent({ highlightClass, tdTableRow })
    function clickAndCopy(event) {
        copy(caseNumTd.textContent)
        if (!tdTableRow.className.includes('associatedDocs')) { doClick(tdTableRow) };
    };
};
function modifyTaxonomy(taxonomy) {
    if (!taxonomy || !taxonomy.textContent) { return };
    if (taxonomy.textContent.includes("Marked for Deletion")) {
        taxonomy.parentElement.classList.add('hideDeleted')
    };
    let newTaxonomy = taxonomySwaps.get(taxonomy.textContent) ?? taxonomy.textContent
    replaceChildrenWithSpan(taxonomy, { title: taxonomy.textContent, textContent: newTaxonomy });
};
function modifyDate(originalDate) {
    if (!originalDate || !originalDate.textContent) { return };
    let dateSpan = originalDate.querySelector('span') || originalDate
    let formattedDate = dateFuncs.formatDate(originalDate.textContent.split(' ')[0].replace(/-/g, "/"), "mdyy")
    dateSpan.textContent = formattedDate ?? originalDate.textContent
};
function modifyCreatedModifiedBy(createdModifiedBy) {
    if (!createdModifiedBy || !createdModifiedBy?.textContent) { return };
    createdModifiedBy.title = createdModifiedBy.textContent
    createdModifiedBy.textContent = createdModifiedBy.textContent.split(/[@ ]/)[0]
};

async function modifyTablesAsLoaded() {
    if (!page.hasOwnProperty('primaryTableLoc')) { return };
    gbl.refVars.primaryTableLoc ??= tableLocQuery('primaryTableLoc')
    if (!gbl.refVars.primaryTableLoc) { return };
    gbl.refVars.primaryTableLoc.classList.add('dpcTableLoc')
    gbl.refVars.primaryTableLoc?.addEventListener('mouseleave', () => { visualIndicatorIfPdfSelected() });
    const watchForTablesBeingLoaded = new MutationObserver(() => {
        tbodLoadedEles(gbl.refVars.primaryTableLoc)?.forEach(tbod => { modifyDocumentTables(tbod) })
    });
    watchForTablesBeingLoaded.observe(gbl.refVars.primaryTableLoc, { childList: true, subtree: true });
    let primaryTbodLoadedEles = tbodLoadedEles(gbl.refVars.primaryTableLoc)
    if (primaryTbodLoadedEles) { Array.fromAsync(primaryTbodLoadedEles, async tbod => await modifyDocumentTables(tbod) ) };

    if (["CaseFile", "Subs"].includes(page.alias)) { return};
    const watchForPrimaryTableLocExistence = new MutationObserver(() => { // if !primaryTableLoc.isConnected, disconnect other observer, reset primaryTableLoc, restart observer //
        if (gbl.refVars.primaryTableLoc.isConnected && gbl.refVars.primaryTableLoc.parentElement) { return };
        watchForTablesBeingLoaded.disconnect()
        gbl.refVars.primaryTableLoc = tableLocQuery('primaryTableLoc')
        watchForTablesBeingLoaded.observe(gbl.refVars.primaryTableLoc, { childList: true, subtree: true });
        let primaryTbodLoadedEles = tbodLoadedEles(gbl.refVars.primaryTableLoc)
        if (primaryTbodLoadedEles) { Array.fromAsync(primaryTbodLoadedEles, async tbod => await modifyDocumentTables(tbod) ) };
    });
    watchForPrimaryTableLocExistence.observe(mainBody, { childList: true, subtree: true });
};
// WORK IN PROGRESS - DON'T REPEAT YOURSELF //
// function foundPrimaryTable(tableLoc, tableClass) {
//     tableLoc.classList.add(tableClass)
//     tableLoc?.addEventListener('mouseleave', () => { visualIndicatorIfPdfSelected() });
// };
function modifyTablesAsLoadedSecondary() {
    if (!page.hasOwnProperty('secondaryTableLoc')) { return };
    gbl.refVars.secondaryTableLoc ??= tableLocQuery('secondaryTableLoc')
    if (!gbl.refVars.secondaryTableLoc.length) { return };
    gbl.refVars.secondaryTableLoc?.forEach( tableLoc => { tableLoc.classList.add('secondaryTableLoc') })
    let secondaryTbodLoadedEles = tbodLoadedElesSecondary(gbl.refVars.secondaryTableLoc)
    if (secondaryTbodLoadedEles) { Array.fromAsync(secondaryTbodLoadedEles, async tbod => await modifyDocumentTablesSecondary(tbod) ) };
    const watchForTablesBeingLoaded = new MutationObserver(() => { tbodLoadedElesSecondary()?.forEach(tbod => { modifyDocumentTablesSecondary(tbod) }) });
    gbl.refVars.secondaryTableLoc.forEach( tableLoc => { watchForTablesBeingLoaded.observe(tableLoc, { childList: true, subtree: true }); })
};
modifyTablesAsLoaded().then(() => { modifyTablesAsLoadedSecondary() })
// \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\ MODIFICATIONS END /////////////////////////////////////////////////////////////////////////////////////////////////
// 〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓


// 〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓
// ///////////////////////////////////////////////////////////////////////////// FUNCTION_LIBRARY SECTION START \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\
function convertToJoinedStr(tbj, joiner) {
    let tbjType = getTypeof(tbj)
    switch(tbjType) {
        case "String": return tbj;
        case "Object": return Object.values(tbj).join(joiner);
        case "Array": return tbj.join(joiner);
    };
};
function getTypeof(testSubject) {
    switch(true) {
        case "": return "String";
        case !testSubject: return "Null";
        case Number(testSubject): return "Number"
    };
    return String(testSubject.constructor).match(/(?<=function )[A-Za-z]+(?=\(\))/)?.[0];
};
function locateByHref(href, rootEle=document) { return rootEle.querySelector('[href^="' + href + '"]') };
function openLinkFormatter(pageName, openLinkCaseNum) { // change "casenum" to something more generic?
    return new Map([
        ["CaseFile", "/CWRF/Case%20File.aspx?SystemRecordID=CASENUM&SOR=" + gbl.refVars.edition.SOR],
        ["DocumentDiscovery", "/CWRF/Document%20Discovery.aspx?" + gbl.refVars.edition.docDiscSearch + "=CASENUM"],
        ["HomePage", "https://" + editionCode + countyCode + ".caseworkscloud.com/CWRF/Home.aspx"],
        // ["Subs", "/Lists/Subscription/Subscriptions.aspx#InplviewHasha58096de-cccd-44dd-9312-4b41ef7cdffc=CASENUM" + openLinkCaseNum],
    ]).get(pageName)?.replace("CASENUM", openLinkCaseNum)
};
function removeBlankKeys(obj) { Object.keys(obj).forEach(key => { if (!obj[key]?.length && !obj[key]) { delete obj[key] } }); return obj; };
function testCaseNumValidity(caseNumber) { caseNumber = caseNumber?.replace(/\s/g, ''); return (gbl.refVars.edition.caseNumFormat)?.test(caseNumber) ? caseNumber : undefined }; // MAXIS/MEC2: 1-7 digits. METS: 8 digits. PRISM: 10 + 2 digits.
function triggerEventOnValueAssigned(ele) { // triggers on: input (user, program), select (program) // works in MEC2, does not work in CW. The CW change is probably set to not bubble/stopProp //
    ele = sanitize.query(ele)
    if (!ele) { return };
    const { get, set } = Object.getOwnPropertyDescriptor(ele.constructor.prototype, 'value');
    Object.defineProperty(ele, 'value', {
        get() { return get.call(this) },
        set(newValue) {
            set.call(this, newValue); // Set the actual value using the native setter //
            this.dispatchEvent(new CustomEvent('valueassigned', { detail: newValue }));
        },
        configurable: true,
        enumerable: true,
    });
    return ele;
};
function setInput(inputElement, newValue) {
    if (newValue) {
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor( window.HTMLInputElement.prototype, "value" ).set;
        nativeInputValueSetter.call(inputElement, newValue);
    };
    inputElement.dispatchEvent(new Event('input', { bubbles: true }));
}
function stopEvent(event, ...list) {
    list = [list].flat()
    if (["all", "browser"].some( item => list.includes(item) )) { event.preventDefault(); };// user-agent actions // AKA browser //
    if (["all", "self"].some( item => list.includes(item) )) { event.stopImmediatePropagation(); };// other events on same element, if added after this event //
    if (["all", "bubble", "bubbling"].some( item => list.includes(item) )) { event.stopPropagation(); };// bubbling //
};
///////////////// element locators /////////////////
function findDeepestElementWithText(text, root = document.body) {
    const iterator = document.createNodeIterator( root, NodeFilter.SHOW_TEXT, {
        acceptNode: function(node) { return node.textContent.includes(text) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; }
    });
    let deepestElement = null, maxDepth = -1, currentNode;
    while (currentNode = iterator.nextNode()) {
        let depth = 0, parent = currentNode.parentElement;
        while (parent && parent !== root) { depth++; parent = parent.parentElement; };
        if (depth > maxDepth) { maxDepth = depth; deepestElement = currentNode.parentElement; };
    };
    return deepestElement;
};
///////////////// element locators (script specific) /////////////////
function tbodLoadedEles() {
    return page.singleTable
        ? [ gbl.refVars.primaryTableLoc.querySelector('tbody') ] // single table: first table body found in primaryTableLoc, no #id //
        : page.alias === "DocDisc" // DocDisc doesn't use 'isloaded' //
            ? Array.from(gbl.refVars.primaryTableLoc?.querySelectorAll('tbody:has(>tr.ms-itmhover)')) // DocDisc //
            : Array.from(gbl.refVars.primaryTableLoc?.querySelectorAll('tbody[id^=tbod]'))?.filter(ele => ele.getAttribute('isloaded') === "true") // multiple tables: all tbody elements with #id that starts with tbod //
};
function tbodLoadedElesSecondary() { // flattens an array of nodeLists (multiple querySelectorAll) // filters to attribute isloaded:true //
    return Array.from( gbl.refVars.secondaryTableLoc, loc => loc.querySelectorAll('tbody[id^=tbod]') )?.flatMap( nodeList => [...nodeList] )?.filter(ele => ele.getAttribute('isloaded') === "true");
};
async function tableLocator(tableQueryStr, tableAncestor = document) {
    let foundQuery = [tableQueryStr].flat().reduce((found, query) => found ?? tableAncestor.querySelector(query) ?? found, null); // for single tables that have multiple locations, which need to be prioritized //
    return !foundQuery ? undefined : await waitForTableCells(foundQuery)
};
function tableLocQuery(loc) {
    switch(loc) {
        case "primaryTableLoc": return mainBody.querySelector(page[loc]);
        case "secondaryTableLoc": return mainBody.querySelectorAll(page[loc])
    };
}
///////////////// element creators / manipulators /////////////////
function addCSSStyleSheet(rules) {
    rules = convertToJoinedStr(rules, " ")
    const newStyleSheet = new CSSStyleSheet();
    rules && newStyleSheet.replaceSync(rules)
    document.adoptedStyleSheets.push(newStyleSheet)
    return newStyleSheet;
};
function addSideNavLink(href, textContent, placeAfterHref) {
    locateByHref(placeAfterHref, gbl.sideNav.menu)?.closest('li')
        ?.insertAdjacentElement('afterend', ...arrangeElements( [createNewEle('li', { classList: "static wonks" }), [createNewEle('a', { href, classList: "ms-core-listMenu-item" }), [createNewEle('span', { textContent }) ], ], ]) );
};
function addStyling(ele, styleObj) { // to circumvent optional chaining restrictions //
    if (!ele) { return };
    Object.entries(styleObj).forEach(([property, value] = []) => { ele.style[property] = value });
};
function arrangeElements(elementArray) {
	const validArray = arrToCheck => Array.isArray(arrToCheck) && arrToCheck.length > 0
    if (!validArray(elementArray)) { return };
	return elementArray.map((item, i, arr) => validArray(item) ? subLevels(item, arr[i-1]) : item ).filter(e=>e)
	function subLevels(eleArr, parent) {
		eleArr.forEach((item, i) => {
			let newParent = Array.isArray(item) ? parent.lastElementChild : parent
			validArray(item) ? subLevels(item, newParent) : newParent.appendChild(item)
		});
	};
};
function createExpandoContainer({ textContent, open, classList, detailsClassList, detailsStyle, id, summaryClassList, summaryStyle, childList=[] } = {}) {
    let outerExpando = createNewEle( 'details', removeBlankKeys({ classList: detailsClassList, style: detailsStyle, id: id?id+"Details":"", open }) ),
        summary = createNewEle('summary', removeBlankKeys({ classList: summaryClassList, style: summaryStyle, id: (id?id+"Summary":""), }) )
    summary.append( createNewEle('span', { textContent }) )
    outerExpando.append( summary, ...childList );
    return outerExpando;
};
function createNewEle(nodeName, attribObj={}, dataObj={}) {
    let newEle = Object.assign(document.createElement(nodeName), attribObj);
    Object.entries(dataObj)?.forEach(([dataName, dataValue] = []) => { newEle.dataset[dataName] = dataValue });
    return newEle;
};
function createSlider({ textContent, title, id, checked, fontSize, classes: extraClasses, styles: extraStyles } = {}) {
    let sliderContainer = createNewEle('div', { classList: ["toggle-slider", extraClasses].flat().join(' '), style: extraStyles }), sliderCheckbox = createNewEle('input', { type: "checkbox", id, checked })
    sliderContainer.append(...arrangeElements([
        createNewEle('label', { title, textContent, for: id }),
        createNewEle('label', { classList: "switch", style: (fontSize && "font-size: " + fontSize + ";") }),
        [sliderCheckbox,
         createNewEle('span', { classList: "slider round" })
        ]
    ]) );
    return { container: sliderContainer, checkbox: sliderCheckbox };
};
function doWrap({ target, nodeName='div', attributes={} }={}) {
    target = target.nodeName === "#text" ? target : sanitize.query(target)
    const wrappingElement = createNewEle(nodeName, attributes);
    target.replaceWith(wrappingElement);
    wrappingElement.append(target);
    return wrappingElement;
};
function radioKilledTheOtherinputsStar(radEle, radName) {
    if (!radEle || !radEle instanceof HTMLElement) { return };
    let radEleNodeName = radEle?.nodeName, radEleRow = radEle?.closest('tr')
    let startingYes = ( radEle.value === "Yes" || radEle.checked === true) ? { checked: true } : {},
        startingNo = ( radEle.value === "No" ) ? { checked: true } : {}
    let repRadCont = createNewEle('td', { style: "display: inline-block;", classList: "wonks ms-formbody" }), // switched to td, inline-block, changed gap to margin-rights on labels, added ms-formbody //
        repRadNoCont = createNewEle('div', { style: "display: inline-block;", classList: "radAnswer" }),
        repRadNo = createNewEle( 'input', Object.assign({ type: "radio", id: radName + "No", name: radName + "Name", value: "No", style: "margin: 0 10px 0 0;", classList: "wonks-radio", }, startingNo) ),
        repLabelNo = createNewEle('label', { htmlFor: repRadNo.id, textContent: "No", style: "margin-right: 5px;" }),
        repRadYesCont = createNewEle('div', { style: "display: inline-block;", classList: "radAnswer" }),
        repRadYes = createNewEle( 'input', Object.assign({ type: "radio", id: radName + "Yes", name: radName + "Name", value: "Yes", style: "margin: 0 10px 0 0;", classList: "wonks-radio", }, startingYes) ),
        repLabelYes = createNewEle('label', { htmlFor: repRadYes.id, textContent: "Yes", style: "margin-right: 5px;" })

    repRadCont.append( ...arrangeElements([
        repRadNoCont,
        [repLabelNo, repRadNo],
        repRadYesCont,
        [repLabelYes, repRadYes],
    ]) );
    radEle.closest('td').style.display = "none"
    radEleRow?.append( repRadCont )
    radEleRow.classList.add('radRow')
    repRadCont?.addEventListener('click', clickEvent => {
        let radAnswer = clickEvent.target?.closest('.radAnswer')?.querySelector('input')
        if (!radAnswer.value) { return };
        if (clickEvent.target.nodeName !== "INPUT") { radAnswer.click(); radAnswer.focus() }; // clicks the input if the e.g, label is clcked //
        switch(radAnswer.value) {
            case "No": switchOrigToNo(radEleNodeName); break;
            case "Yes": switchOrigToYes(radEleNodeName); break;
        };
    });
    function switchOrigToNo(radEleNodeNameNo) {
        switch(radEleNodeNameNo) {
            case "INPUT": radEle.checked = false; break;
            case "SELECT": radEle.value = "No"; break;
        };
    };
    function switchOrigToYes(radEleNodeNameYes) {
        switch(radEleNodeNameYes) {
            case "INPUT": radEle.checked = true; break;
            case "SELECT": radEle.value = "Yes"; break;
        };
    };
};
function replaceChildrenWithSpan(td, spanProperties) { td.replaceChildren( createNewEle('span', spanProperties) ) };
function toggleSliderVisibility(isChecked, styleName, styleSheet) {
    switch(isChecked) {
        case true: styleSheet.replaceSync("." + styleName + " { display: none; }"); break;
        case false: styleSheet.replaceSync("." + styleName + " {}"); break;
    };
};
function toggleVisible(element, trueFalse) {
    element = Array.isArray(element) ? element : element instanceof NodeList ? [...element] : [element]
    element.forEach( ele => { ele = sanitize.query(ele); ele.style.visibility = trueFalse ? 'visible' : 'hidden' } );
};
function showElement(element, trueFalse) { (Array.isArray(element) || element instanceof NodeList ? [...element] : [element]).forEach( ele => { ele = sanitize.query(ele); trueFalse ? ele.classList.remove('hidden') : ele.classList.add('hidden') } ) }; // true to remove hidden, false to add hidden;

///////////////// Output: text / visual indicators /////////////////
function copy(text) { if (typeof text !== 'string') { return }; navigator.clipboard.writeText(text) };
function snackBar(sbText, title="Copied!", doCopy=true) {
    if (!sbText) { return };
    document.getElementById('snackBarDiv')?.remove()
    let style = ""
    let snackBarDivs = {
        container: createNewEle('div', { id: "snackBarDiv", classList: "wonks" }),
        title: createNewEle('span', { textContent: title }),
        textarea: createNewEle('div'),
    };
    title !== "notitle" && snackBarDivs.container.appendChild( snackBarDivs.title )
    snackBarDivs.container.append( snackBarDivs.textarea )
    snackBarDivs.textarea.append( ...(sbText?.toString().split('\n').map( textLine => createNewEle('span', { textContent: textLine }) )) )
    mainBody.appendChild(snackBarDivs.container)
    doCopy && copy(snackBarDivs.textarea.textContent)
};
function verbose() { console.info( ...arguments, "|  (Verbose line: " + (Number((new Error).stack.split('\n')[2].split(':').at(-2))-1) + ")" ) }; // Edge version //
function verbWarn() { console.warn( ...arguments, "|  (VerbWarn line: " + (Number((new Error).stack.split('\n')[2].split(':').at(-2))-1) + ")" ) }; // Edge version //
function visualIndicatorIfPdfSelected() {
    let selectedLength = document.querySelectorAll('tr.s4-itm-selected:has(td.ms-vb-icon > img[alt="pdf File"])').length
    switch(selectedLength) {
        case 0: ribbon.classList.remove('pdfSelected'); break;
        default: ribbon.classList.add('pdfSelected'); break;
    };
};

///////////////// MUTATION OBSERVERS /////////////////
function monitorForTableDestruction(existingTable, existingTableQuery, tableAncestor = document, ifTableDestroyedFn) {
    const waitForOldTableToBeDestroyed = new MutationObserver(async () => {
        if (existingTable?.isConnected && existingTable?.parentElement) { return };
        existingTable = tableLocator(existingTableQuery, tableAncestor).then(replacementTable => {
            modifyDocumentTables(replacementTable)
            if (ifTableDestroyedFn) { ifTableDestroyedFn(replacementTable) };
            return replacementTable;
        });
    });
    waitForOldTableToBeDestroyed.observe(tableAncestor, { childList: true, subtree: true });
};
async function waitForTableCells(awaitedTable) {
    return new Promise((resolve, reject) => {
        if (!awaitedTable) { reject("CaseWonks Custom Error: Table does not exist or no longer exists (waitForTableCells)") };
        if ( awaitedTable?.querySelector('tbody tr > td:nth-child(2)') ) { resolve( awaitedTable ) }
        else {
            const observer = new MutationObserver(() => {
                if (awaitedTable?.querySelector('tbody tr > td:nth-child(2)')) {
                    observer.disconnect();
                    resolve( awaitedTable );
                };
            });
            observer.observe(awaitedTable, { childList: true, subtree: true, });
        };
    });
};
async function waitForEleWithAncestor(awaitedEleStr, anchorEle=document.body) {
    if (!anchorEle) { return };
    awaitedEleStr ??= 'tbody[id^=tbod]'
    const awaitedEleLocate = () => anchorEle.querySelector(awaitedEleStr)
    return new Promise((resolve, reject) => {
        let awaitedEle = awaitedEleLocate()
        if ( awaitedEle) {
            resolve( awaitedEle ) }
        else {
            const observer = new MutationObserver(mutations => {
                awaitedEle = awaitedEleLocate()
                if (awaitedEle) { observer.disconnect(); resolve( awaitedEle ); }
            });
            observer.observe(anchorEle, { childList: true, subtree: true, });
        };
    });
};

async function countTotalDocsOnPage() { // For those pages where no total doc count exists, adds the count to the link located directly above the table //
    let docTableArea = tableLocQuery('primaryTableLoc'), docTable = await waitForEleWithAncestor('table[summary="Document Processing Center"].ms-listviewtable > tbody', docTableArea),
        currentPageLink = mainBody.querySelector('a.ms-pivotControl-surfacedOpt-selected'), totalDocCount = docTable?.querySelectorAll('tr')?.length
    if (!docTable || !currentPageLink || !totalDocCount) { return };
    if (currentPageLink.children?.length) { currentPageLink.children[0].textContent = " (" + totalDocCount + ")" }
    else { currentPageLink.append(createNewEle('span', { textContent: " (" + totalDocCount + ")", classList: "totalDocCount", })) }
    // currentPageLink.textContent = currentPageLink?.textContent + " (" + (docTable.querySelectorAll('tr').length ?? '') + ")"
};
// row count / highlighting //
function highlightAdd({ highlightClass, tdTableRow }={}) {
    const trMatched = tdTableRow.closest('table').getElementsByClassName(highlightClass)
    highlightClickCount(trMatched.length)
    Array.from(trMatched, tr => { tr.classList.add('associatedDocs')} );
};
function highlightRemove() {
    Array.from(mainBody.querySelectorAll('tr.associatedDocs'), tr => { tr.classList.remove('associatedDocs') });
};
function highlightEvent({ highlightClass, tdTableRow } = {}) { // added { capture: true } to each event, to attempt to prevent the reverse click effect //
    tdTableRow?.addEventListener('click', highlightOnClickEvent, { capture: true });
    tdTableRow.querySelector('.ms-vb-imgFirstCell, .ms-vb-firstCell')?.addEventListener('click', highlightOnClickEvent, { capture: true });
    function highlightOnClickEvent(clickEvent) {
        verbose("selected:", !!tdTableRow.className?.includes('s4-itm-selected'), "associated:", !!tdTableRow.className?.includes('associatedDocs'))
        if (highlightClass === gbl.refVars.highlight.selectedClass && !tdTableRow.className?.includes('s4-itm-selected') && tdTableRow.className?.includes('associatedDocs')) { return }; // matches current criteria (case#) & already highlighted & not selected. //
        gbl.refVars.highlight.selectedClass = highlightClass // sets the global variable //
        highlightRemove()
        if (highlightClass === "noHighlight" || tdTableRow.className?.includes('s4-itm-selected')) { return highlightClickCount('') };
        highlightAdd({ highlightClass, tdTableRow })
    };
};
async function highlightClickCount(rowCount) {
    gbl.eles.clickedCount.textContent = rowCount;
    if (!gbl.eles.clickedCountCont.isConnected || !gbl.eles.clickedCountCont.parentElement) { waitForEleWithAncestor('#NCTCaseWorksGroup > .ms-cui-groupContainer > .ms-cui-groupTitle', ribbon).then(ribbonEle => ribbonEle.append( gbl.eles.clickedCountCont )) };
};
// \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\ FUNCTION_LIBRARY SECTION END /////////////////////////////////////////////////////////////////////////////////////////////
// 〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓〓
console.timeEnd('CaseWonks load time')
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
