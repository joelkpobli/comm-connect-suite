# src/lib/weechat
- Live broadcasting passes are catalogue items defined in stream-pass (streamKind + streamDays): fulfillment adds days through grant_stream_pass with reference stream:<payment ref>, never points or wallet validity, and checkout requires the camera licence; one definition feeds the site, both checkouts and the Windows rights.
- Affiliate rules live in affiliate (rates, discount, exclusions) and affiliate.server: grantItem records the commission before crediting, unique per referred buyer and per payment reference, and a referral price is accepted only when the server-written checkout metadata carries the promo mark; this keeps "first pack only" and the advertised figures true on every payment path.

- Assistant knowledge reads shared catalogue, rates, affiliate rules and guides; DeepSeek calls stay server-side through the owner’s connector, with durable daily quotas and founder-only ticket access, so replies cannot spend without bounds or expose private tickets.
- Affiliate withdrawal details are checked by parsePayout in affiliate (one definition for the form, the server validator and the summary the founder pays from) and stored in affiliates.payout_details; applyAffiliate never reopens an approved file, so the payment destination cannot be changed by the member after approval.

- Swap Live uses up to three provider accounts in order (vidu-accounts.server: VIDU_API_KEY, _2, _3); only an exhausted account passes to the next at call start, and each call records its account in vidu_lives.account so its state and bill are read where it was opened.
