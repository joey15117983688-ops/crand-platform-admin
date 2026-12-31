// 每行依次为稳定标识、三个模式的默认开关、前置项、名称、说明。! 为现场判断。
const ruleModes = ['专业模式', '标准模式', '练习模式']
const ruleSource = `
#开局与目标球
rack 110 - 标准摆球 红球紧密排成三角，顶球靠近粉球且不相贴，六颗彩球各归本点。
first 110 - 首局开球权! 抽签获胜方选择先开或由对手开球。
alternate 110 - 逐局轮换开球 后续各局双方轮流开球，重开本局沿用原开球方。
opening 110 - 开球与手中球 母球从D区内或线上击出，可向任意方向行进，开局先打红球。
start 110 - 开局有效性! 确认开球方、白球位置及开球动作；错误顺序按发现时点处理。
target 110 - 红彩交替 打进红球后选一颗彩球，彩球打进后再打红球。
declare 110 - 指定彩球! 目标不明确时由裁判要求声明，出杆前可改选。
lastRed 110 - 最后一颗红球 合法打进最后一红后仍可选打一颗彩球，此后进入清彩。
clear 110 - 顺序清彩 依次打黄、绿、棕、蓝、粉、黑，合法入袋的彩球不再复位。
handCheck 110 - 手中球摆放检查! 以杆头击中母球时的位置为准，裁判可协助核对是否出界。
shotLimit param - 单杆限时 常规对局的默认出杆时间，限时赛按专项规则执行。
#得分与换手
red 110 - 红球计分 每颗合法入袋的红球计1分。
colours 110 - 彩球计分 黄2分、绿3分、棕4分、蓝5分、粉6分、黑7分。
multi 110 - 同杆多颗红球 红球为目标时，所有合法落袋的红球逐颗累计。
legal 110 - 有效落袋 只计算本杆合法目标球；跳回台面的球不算入袋。
continue 110 - 有效得分续打 计分后保持击球权，更新连续得分和下一目标。
turn 110 - 无有效得分换手 未得分则结束本次上手，按罚后选择或正常顺序换人。
break 110 - 连续得分与单杆最高 仅累计本次上手的进球分，罚分不计入单杆。
stroke 110 - 击球结束与记分 球全部静止并完成必要复位后确认本杆，待核对事件不重复入账。
remaining 110 - 台面剩余分 红球阶段按每红配黑估算，清彩阶段累加剩余彩球分值。
lead 110 remaining 超分提示 分差大于剩余可得分时提示需借助罚分，不自动判负。
#彩球复位与台面
respot 110 - 彩球回点 红球阶段打进的彩球、违规落袋或离台的彩球按规定复位。
redOut 110 - 红球不回点 已离台或落袋的红球通常不补回，整杆复原等例外另行处理。
occupied 110 - 原点被占 优先选用空闲点位中分值最高的球点。
priority 110 occupied 多颗彩球同时复位 多球需要回点且发生占位冲突时，高分球优先。
allBusy 110 occupied 所有点位被占 沿原点朝顶库方向尽量靠近原点摆放，不得与其他球相贴。
fallback 110 allBusy 粉球与黑球无位! 朝顶库方向无空间时，在纵向中线上寻找距原点最近的可用位置。
misplaced 110 - 错点、漏摆与错摆红球! 出杆前可纠正；出杆后按可识别性、遗漏原因和当前球局处理。
touch 110 - 贴球判定! 确认母球是否贴住目标球或可选目标，声明贴球后须打离。
touchOn 110 touch 贴住合法目标球! 按贴球及指定情况认定已接触目标，无须再次击中该球。
touchOff 110 touch 贴住非目标球! 打离时不得带动贴球，仍须先击中合法目标。
touchShift 110 touch 贴球自行移动! 排除击球方责任，出杆前接触关系变化时由裁判复原。
pocket 110 - 袋口球自行落袋! 与本杆无关则放回；短暂停顿后因本杆落袋按正常落袋处理。
pocketRedo 110 pocket 袋口球影响线路! 还原受影响球位，无犯规由原方重打；有犯规按罚后选择处理。
external 110 - 外力干扰与球位复原! 裁判、旁人或外物造成移动时还原合理位置，不归责于击球方。
#基础犯规
penalty 110 - 犯规罚分 开启后按勾选项目向对方加分。关闭会清除关联勾选，仍按目标球规则记分。
scratch 110 penalty 母球落袋 母球进袋按目标球值和最低罚分计罚，下一杆从手中球开始。
empty 110 penalty 空杆 母球未碰到任何物球，按应击球值计罚。
wrongFirst 110 penalty 先碰非目标球 比较应击球与首碰球的分值，按较高值计罚。
wrongPot 110 penalty 非目标球落袋 比较应击球与违规落袋球的分值，按较高值计罚。
offTable 110 penalty 球离台 母球或物球被击出台面，按涉及球值计罚，并分别处理摆放。
doubleHit 110 penalty 同时首碰多球! 合法双红或自由球与正球同时首碰除外，其余比较相关球值。
badHand 110 penalty 违规使用手中球! 开球或手中球从D区外违规击出，按应击球值判罚。
handContact 110 penalty 摆放母球碰动其他球! 核对被碰球值，手中球状态按责任和球权处理。
early 110 penalty 球未停稳即出杆! 涉及运动中的球时，比较目标球和相关球的分值。
earlySpot 110 penalty 彩球尚未摆好即出杆! 普通彩球取应击球与待复位球的较高分值，自由球复位按应击球值计罚。
earlyClean 100 penalty 清洁球未归位即出杆! 按目标球或尚未归位球的较高分值判罚。
#动作与器材犯规
body 100 penalty 身体或衣物触球! 身体、衣物接触比赛用球或球位标记时核对责任和球值。
cueTouch 100 penalty 球杆或辅助器械触球! 除合法击打母球外，球杆、架杆等碰动球或标记物需判罚。
twice 100 penalty 连击! 同一次击球中杆头多次击打母球。
push 100 penalty 推杆! 核对杆头与母球的持续接触，极近距离薄切等例外交裁判判断。
jump 100 penalty 跳球! 判断母球越过物球的情形，排除合法首碰后的弹起等例外。
feet 100 penalty 双脚离地! 出杆时双脚均未触地，轮椅使用者适用合理例外。
badCue 100 penalty 使用不合规球杆! 违反球杆规格时按目标球值判罚。
leftTool 100 penalty 遗留器材干扰! 运动球碰到遗留在球台上的击球器具时核定责任。
toolFault 100 - 辅助器材故障! 自带或借用器材由使用方负责；场地方提供器具故障可免罚并复位。
#固定七分与特殊处罚
measure 100 penalty 使用物件测距! 任何一方用物件测量间隙或距离，判给对方7分。
outside 100 penalty 使用台外球! 任何一方利用已离开球台的球，判给对方7分。
repeatRed 110 penalty 连续两杆击打红球 红球或替代红球的自由球得分后，下一杆再打红球罚7分。
falseCue 110 penalty 错用母球! 开局后以白球以外的球作母球，罚7分。
undeclared 100 penalty,declare 拒绝指明目标球! 经裁判要求仍不声明所打球，罚7分。
beforeNom 100 penalty,declare 指定彩球前犯规! 打进红球或替代红球的自由球后，在指定彩球之前犯规罚7分。
consult 100 penalty 复位协商时触球! 协商复位期间任一方以身体、衣物或器材触球判罚7分。
intrusion 100 penalty 非击球方越序干扰! 还原被扰动球位，按涉及球值处罚，原击球方继续。
intentional 100 penalty 故意移动静止球! 非击球方可选择现位或复原后接打，也可要求对手打。
moving 100 penalty 故意干扰运动球! 由裁判核定责任、球位、处罚及是否构成不当行为。
#罚分结算与接打
minPenalty param - 最低罚分 按该模式设定的下限计罚，常规斯诺克为4分。
value 110 penalty 按球值确定罚分 依据具体犯规比较目标球及涉及球，固定七分项目单独处理。
highest 110 penalty 同杆多项犯规 同一杆只计最高一项罚分，不把多项相加。
voidPot 110 penalty 犯规杆得分无效 取消当前违规杆的进球分，保留此前合法得分。
incoming 110 penalty 罚后接打 由非犯规方从现有球位接打，母球不在台面时改为手中球。
again 110 incoming 要求犯规方再打 对手可要求犯规方从留下的位置再次击球，已作出的要求不可撤回。
choice 110 again 重打时重新选球 在合法目标范围内可改变打法或选球，正常计算有效得分。
preStroke 100 again 击球前触球复原! 击球前已犯规，可依规则要求恢复球位并由原方再打。
late 100 penalty 逾时提出犯规! 下一杆已击出且此前未成立的违规申诉，按正式裁决时限处理。
hand 110 - 母球重新摆放 母球落袋或出台后提示手中球，即使免罚也需处理摆放。
#斯诺克与自由球
snooker 110 - 斯诺克判定! 核对能否直线击到任一目标球两侧边缘；仅库边遮挡不构成斯诺克。
snookerHand 110 snooker 手中球遮挡判定! 检查D区内所有合法摆位，存在可解位置时不能直接判为斯诺克。
free 100 penalty,snooker 犯规后自由球! 犯规后形成斯诺克，接打方可指定一颗非正球代替目标球。
freeValue 100 free 自由球计分与复位 替代球按当前目标分值计分，落袋后回点。
freeFirst 100 free 自由球首碰 必须先碰指定自由球，允许与合法正球同时首碰。
freeBoth 100 freeValue 自由球与正球同进 红球阶段逐颗计分；彩球阶段仅计一次正球分，替代球回点。
freeBlock 100 free 自由球反做障碍! 未得分后不得用指定自由球遮挡全部目标，仅剩粉、黑或依错摆规则仅余黑球和另一彩球时例外。
freeCancel 100 free,again 自由球资格取消 要求原击球方再打或要求复原球位时取消本次自由球选择。
#无意识救球与复位
miss 100 penalty,again 犯规与无意识救球! 裁判确认是否尽力解球，不能仅凭未击中直接判无意识救球。
exception 100 miss 超分与无解例外! 区分需罚分追赶且非故意、客观无法击中且力度足够等情况。
line 100 miss 直线路径可达! 存在直达任一合法目标部分的路径时，按可达性和例外核定漏击。
replace 100 miss 复原后重打! 可要求从原位重打，复原所有相关球并恢复原目标范围。
consultation 100 replace 球位协商! 可参考录像并听取双方意见，最终由裁判确认复位结果。
warning 100 replace,line 连续漏击警告! 可正面击中整球等规定条件下，原位第二次失败后再要求复位须警告。
third 100 warning 警告后再次漏击! 有效警告后在同一复位序列再次失败才可判负，不能仅按次数判罚。
resetMiss 100 miss 连续判罚中止 改从留下的位置重打等情形终止原位连续判罚序列。
preMiss 100 replace 复位后出杆前犯规! 未发生击球时不追加漏击判定，另行处理犯规与既有警告。
#局末与胜负
lastBlack 110 - 仅余黑球 首次进球或违规通常结束本局，同分或累计分赛制按对应规则处理。
tie 110 lastBlack 平分争黑 常规局末同分时重摆黑球，母球改为手中球。
draw 110 tie 争黑开球权! 抽签决定选择权，首先进球或违规决定本局胜负。
winner 110 - 单局结果 按已确认的比分、认输或裁判判决确定本局结果。
series 110 winner 整场胜负 按赛前约定的局制累计胜局，达到获胜条件后结束。
aggregate 000 winner 累计总分赛制! 按各局累计得分比较，最后一局结束仍同分则争黑。
concede 110 winner 认输与让局! 核对提出时机、是否需要罚分追赶、对方是否接受及未完单杆。
stalemate 110 - 僵局重摆! 双方同意可立即重开；有异议时由裁判给出继续尝试的期限。
rerack 110 stalemate 僵局重开顺序 清空该局得分，保持原开球方及顺序；争黑僵局只重摆黑球。
award 100 winner 判局负或判场负! 记录裁判判决及依据，按适用赛制结算胜局和未打局。
#球员行为与裁判
conduct 100 - 体育道德与违规警告! 辱骂、持续不当行为、拒绝比赛或严重违规按情节警告或判负。
delay 100 conduct 拖延比赛! 出杆或选球时间明显过长时由裁判警告，重复违规可升级处罚。
nonStriker 100 - 非击球方站位! 避免进入对方视线、干扰出杆或移动球台周边设备。
absence 100 - 离场与代理! 非击球方暂时离场可事先通知裁判并指定代理人。
checkScore 110 - 双方核分! 发现分数不符应尽早提示裁判，核对记分牌及逐杆记录。
referee 100 - 裁判裁决! 主裁判断事实、处理争议和规则未明确事项，必要时参考回放。
marker 100 - 记分员与记录员! 核对比分、连续得分、出杆记录及裁判指令。
noRef 010 - 无裁判对局! 无专职裁判时由对方承担现场核对职责。
access 110 - 无障碍适配! 视需要说明球色、球位，并适用合理的动作判罚例外。
#场地与器材核验
table 100 - 球台与袋口! 核对比赛台面尺寸、台高、六个袋口及赛事认可的袋口模板。
marks 100 - 台面标线与置球点! 核对开球线、D区、六个彩球点及中心纵线位置。
balls 100 - 球组规格! 标准球组含白球、15颗红球和6颗彩球，检查球径、重量一致性及替换许可。
cue 100 - 球杆规格! 核对传统杆形与最短长度要求，非标准球杆交裁判处理。
equipment 100 - 辅助用具! 核对架杆、延长把及适配器材是否获准使用。
clean 110 - 清洁与球位标记! 由裁判标记并清洁指定球，取球期间标记物按原球处理。
#双打专项
pairs 100 - 双打开球与轮次! 仅双打适用。每局确定四人顺序，局内固定，下一局可重新安排。
pairFoul 100 pairs,penalty 双打越序! 同队犯规归给击球方；越序击球需处理搭档失去轮次。
pairAgain 100 pairs,again 双打重打! 指定原犯规者继续击球，之后按既定顺序进行。
pairBlack 100 pairs,tie 双打争黑! 先打方可选本方开球人，之后沿用本局出杆顺序。
pairTalk 100 pairs,penalty 搭档交流限制! 击球方走近球台准备出杆至本次上手结束期间不得商议。
#六红球专项
six 100 - 六红球开局 仅六红球赛制适用。使用6颗红球，未另作规定时沿用常规规则。
sixMiss 100 six,miss 连续复位上限! 原位连续判罚第四次后警告，第五次后不再继续要求原位重打。
sixHand 100 sixMiss 第五次后的选择! 可接打或让对手从现位再打；符合条件时可全台手中球且不再给自由球。
sixBlock 100 six,penalty 指定彩球遮挡! 红球或替代红球进袋后，不得利用指定彩球给对手做成斯诺克。
#限时赛专项
shoot 100 - Shoot Out 单局限时 仅限时赛适用。首杆击出开始计时，整场最多10分钟，专项规定优先。
lag 100 shoot 比球决定开球权! 双方从开球线同时比球，按回球位置及碰库情况决定选择权。
clock 100 shoot 分段限时 前5分钟每杆15秒，后5分钟每杆10秒；限时内出杆允许完成该杆。
timeout 100 clock 超时判罚! 超时至少罚5分，目标球更高时从高，对手获全台手中球。
cushion 100 shoot 每杆碰库或入袋! 至少一球碰库或入袋，否则按最低5分或目标球值中较高者判罚。
shootHand 100 shoot 犯规后全台手中球 对手可在全台摆母球，不得要求重打；通常不适用自由球及无意识救球。
shootEnd 100 shoot 限时赛收局! 僵局不重摆；仅余黑球时首次进球或违规结束，平分转蓝球决胜。
blue 100 shootEnd 蓝球点球决胜! 从D区轮流直接打蓝球，等次数比较进球，按比球结果选先后。
pause 100 clock 暂停、复查与计时故障! 裁判决定暂停、恢复或重置时钟，必要时调阅录像并作最终裁决。
`

const groups = [],
  rows = []
for (const line of ruleSource.trim().split('\n')) {
  if (line.startsWith('#')) {
    groups.push(line.slice(1))
    continue
  }
  const [id, bits, parents, label, ...details] = line.split(' ')
  rows.push({
    id,
    bits,
    group: groups.at(-1),
    parents: parents === '-' ? [] : parents.split(','),
    manual: label.endsWith('!'),
    name: label.replace(/!$/, ''),
    desc: details.join(' '),
    choices:
      id === 'minPenalty' ? [4, 5, 6, 7] : id === 'shotLimit' ? [0, 20, 25, 30, 35, 40, 45] : null,
  })
}
const byId = new Map(rows.map((r) => [r.id, r]))
const excludes = {
  series: 'aggregate',
  aggregate: 'series',
  referee: 'noRef',
  noRef: 'referee',
}
const preset = ruleModes.map((_, i) =>
  Object.fromEntries(rows.map((r) => [r.id, r.choices ? r.choices[0] : r.bits[i] === '1'])),
)
function toggle(mode, r, on) {
  if (mode[r.id] === on) return
  mode[r.id] = on
  if (on) {
    for (const id of r.parents) toggle(mode, byId.get(id), true)
    if (excludes[r.id]) toggle(mode, byId.get(excludes[r.id]), false)
  } else for (const child of rows) if (child.parents.includes(r.id)) toggle(mode, child, false)
}
export { rows, groups, ruleModes, preset, toggle }
