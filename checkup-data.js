window.LAW_CHECKUP_DATA = {
  categories: [
    { id: 'contract', name: '勞動契約' },
    { id: 'wage-hours', name: '薪資與工時' },
    { id: 'overtime-leave', name: '加班費及補休' },
    { id: 'leave', name: '請假與休假' },
    { id: 'insurance-pension', name: '勞保及勞退' },
    { id: 'equality-safety', name: '職場平等及安全' },
    { id: 'resignation', name: '離職相關權益' }
  ],
  questions: [
    {
      id: 'contract-written',
      categoryId: 'contract',
      question: '公司有沒有提供書面勞動契約或任職通知（載明職稱、工資、工時等）？',
      goodAnswer: 'yes',
      explanation: '勞基法沒有強制規定一定要簽書面契約，沒有書面契約不代表你不是正式員工，雇主依然要依法給付工資、辦理勞健保等義務。但有書面文件可以降低雙方對工作條件認知不一致的爭議。',
      lawRefs: '勞動基準法第2條、勞動基準法施行細則第7條',
      docsToCheck: '任職通知、聘僱合約、到職單、公司提供的工作規則',
      relatedCategoryId: 'labor-contract-probation'
    },
    {
      id: 'contract-probation-dismissal',
      categoryId: 'contract',
      question: '公司是否曾表示「試用期內可以隨時資遣你、不用符合法定事由」？',
      goodAnswer: 'no',
      explanation: '試用期不是法外空間。勞動部函釋指出，雇主要終止試用期員工的契約，原則上仍要符合勞基法第11、12條的法定資遣或解僱事由，該給的資遣費、預告期間都不能少（但法院實務見解不完全一致，部分法院會給雇主較大的解僱彈性）。',
      lawRefs: '勞動基準法第11、12條；勞動部（86）台勞資二字第035588號函',
      docsToCheck: '任職通知、試用期相關約定文件、公司口頭或書面的解僱通知',
      relatedCategoryId: 'labor-contract-probation'
    },
    {
      id: 'wage-full-payment',
      categoryId: 'wage-hours',
      question: '工資是否都全額直接發給你本人，沒有被任意扣款或代發給別人？',
      goodAnswer: 'yes',
      explanation: '勞基法規定工資應全額直接給付勞工本人，不能任意扣發、代發給別人，也不能用「員工犯錯」「業績沒達標」等理由片面扣款。例外是法令另有規定（例如代扣所得稅、勞健保費自負額），或勞雇雙方另有約定且出於勞工真實同意、不損害勞工權益。',
      lawRefs: '勞動基準法第22條',
      docsToCheck: '薪資單、銀行存摺入帳紀錄、扣款相關通知或約定文件',
      relatedCategoryId: 'wage-definition'
    },
    {
      id: 'wage-detail-notice',
      categoryId: 'wage-hours',
      question: '公司是否有提供工資明細（工資各項目金額、計算方式）給你？',
      goodAnswer: 'yes',
      explanation: '雇主應提供工資各項目計算方式明細，讓勞工清楚知道工資是怎麼算出來的，不能只給一個總額數字。',
      lawRefs: '勞動基準法第23條',
      docsToCheck: '薪資單、薪資明細表',
      relatedCategoryId: 'wage-definition'
    },
    {
      id: 'overtime-paid-correctly',
      categoryId: 'overtime-leave',
      question: '平日加班是否都有按加成標準取得加班費，或依法換成補休？',
      goodAnswer: 'yes',
      explanation: '平日延長工時，前2小時加給1/3以上、第3-4小時加給2/3以上；勞工也可以選擇依第32條之1換成補休，補休期限屆期或契約終止未補休者，仍須按原加班工資標準補發工資。',
      lawRefs: '勞動基準法第24條、第32條之1',
      docsToCheck: '打卡紀錄、加班申請紀錄、薪資單上的加班費項目、補休紀錄',
      relatedCategoryId: 'overtime-pay'
    },
    {
      id: 'overtime-salaried-excuse',
      categoryId: 'overtime-leave',
      question: '公司是否曾用「你是月薪制／責任制，本來就沒有加班費」當理由不給加班費？',
      goodAnswer: 'no',
      explanation: '月薪制不影響加班費的計算，只要有加班事實，雇主都要依加成標準計算並發給加班費。真正的例外，是職務經勞動部「個別核定公告」為責任制（第84條之1），且雇主已報請地方主管機關核備，才可以另行約定工時與加班費方式。',
      lawRefs: '勞動基準法第24條、第84條之1',
      docsToCheck: '勞動契約、是否有勞動部核定責任制職務的公告文件',
      relatedCategoryId: 'overtime-pay'
    },
    {
      id: 'leave-self-scheduled',
      categoryId: 'leave',
      question: '特別休假是否可以由你自己排定休假日期（不是公司單方指定）？',
      goodAnswer: 'yes',
      explanation: '特別休假原則上由勞工自己排定，雇主僅能在經過協商程序後，於不損及勞工權益的情況下調整，不能片面統一指定全體員工的休假日期。',
      lawRefs: '勞動基準法第38條',
      docsToCheck: '請假辦法、特休排定相關紀錄或公告',
      relatedCategoryId: 'annual-leave'
    },
    {
      id: 'leave-unused-paid',
      categoryId: 'leave',
      question: '年度終結或離職時，沒休完的特別休假是否有折算成工資發給你？',
      goodAnswer: 'yes',
      explanation: '特別休假年度終結沒休完的日數，原則上雇主要發給工資，不管沒休的原因是什麼，公司不能用工作規則規定「逾期未休視為放棄、不予發給」。唯一例外是勞雇雙方協商同意遞延到次一年度。',
      lawRefs: '勞動基準法第38條第4項、勞動基準法施行細則第24條之1',
      docsToCheck: '離職結算單、薪資單上的特休折現項目',
      relatedCategoryId: 'annual-leave'
    },
    {
      id: 'insurance-enrolled-on-day',
      categoryId: 'insurance-pension',
      question: '到職當天，公司是否就有幫你加保勞保、健保？',
      goodAnswer: 'yes',
      explanation: '投保單位應於勞工到職當日，為其辦理加保手續；不能用「試用期不用保」「月底才保」等理由延後投保日期。',
      lawRefs: '勞工保險條例第11條、全民健康保險法相關規定',
      docsToCheck: '勞保異動明細（可上勞保局e化服務查詢）、健保卡',
      relatedCategoryId: null
    },
    {
      id: 'pension-contribution',
      categoryId: 'insurance-pension',
      question: '雇主是否有依法按月提繳至少6%薪資到你的勞退個人專戶（新制）？',
      goodAnswer: 'yes',
      explanation: '適用勞退新制的雇主，應按月為勞工提繳不低於每月工資6%的退休金，而且是雇主額外負擔，不能從勞工薪資中扣除當作提繳金額。',
      lawRefs: '勞工退休金條例第14條',
      docsToCheck: '勞退個人專戶明細（可上勞保局網站或APP查詢）、薪資單',
      relatedCategoryId: 'labor-pension-contribution'
    },
    {
      id: 'equality-harassment-channel',
      categoryId: 'equality-safety',
      question: '公司是否有訂定性騷擾防治措施及申訴管道？',
      goodAnswer: 'yes',
      explanation: '雇主應訂定性騷擾防治措施，並明確規定申訴管道與懲戒方式；僱用受僱者達一定人數以上者，應以書面訂定並公開揭示。',
      lawRefs: '性別平等工作法第13條',
      docsToCheck: '員工手冊、工作規則中的性騷擾防治專章、申訴管道公告',
      relatedCategoryId: 'sexual-harassment'
    },
    {
      id: 'equality-discrimination',
      categoryId: 'equality-safety',
      question: '你是否曾因為懷孕、婚姻或性別等因素，被公司差別對待或暗示要離職？',
      goodAnswer: 'no',
      explanation: '雇主對求職者或員工的招募、僱用、考績、陞遷、退休等，不得因性別、性傾向、婚姻、懷孕等因素而有差別待遇；也不能以懷孕或育嬰留職停薪為由資遣或解僱員工。',
      lawRefs: '性別平等工作法第11條、就業服務法第5條',
      docsToCheck: '相關對話紀錄、考績紀錄、公司內部通知',
      relatedCategoryId: 'employment-discrimination'
    },
    {
      id: 'resignation-job-search-leave',
      categoryId: 'resignation',
      question: '如果是被資遣，公司是否有讓你請「謀職假」（帶薪找工作的時間）？',
      goodAnswer: 'yes',
      explanation: '雇主依法預告終止勞動契約（資遣）時，勞工於接到通知後，可以在工作時間請假外出謀求工作，每星期不得超過2日的工作時間，請假期間工資照給。注意：這項權利只有被資遣的人才有，勞工自請離職沒有謀職假。',
      lawRefs: '勞動基準法第16條第3項',
      docsToCheck: '資遣通知、請假紀錄',
      relatedCategoryId: 'resignation-notice'
    },
    {
      id: 'resignation-service-certificate',
      categoryId: 'resignation',
      question: '離職時，如果你有向公司請求，公司是否願意開立服務證明書給你？',
      goodAnswer: 'yes',
      explanation: '勞動契約終止時，勞工請求發給服務證明書，雇主或其代理人不得拒絕。這項權利不限於被資遣，自請離職一樣可以請求。',
      lawRefs: '勞動基準法第19條',
      docsToCheck: '服務證明書請求紀錄（建議以書面或可留存紀錄的方式提出請求）',
      relatedCategoryId: 'resignation-notice'
    }
  ]
};
