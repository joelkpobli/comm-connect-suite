; Weechat-Setup.exe — installateur tout-en-un (Inno Setup 6)
[Setup]
AppName=Weechat Swap Live
#ifndef AppBuild
#define AppBuild "0"
#endif
AppVersion=0.3.{#AppBuild}
CloseApplications=yes
RestartApplications=no
AppPublisher=Weechat
DefaultDirName={autopf}\Weechat
DefaultGroupName=Weechat
OutputDir=..\..\dist-installer
OutputBaseFilename=Weechat-Setup
Compression=lzma2
SolidCompression=yes
DiskSpanning=no
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
WizardStyle=modern

[Languages]
Name: "fr"; MessagesFile: "compiler:Languages\French.isl"

[Files]
Source: "dist\Weechat\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
Source: "build-assets\vcam\UnityCaptureFilter64.dll"; DestDir: "{app}\vcam"; Flags: ignoreversion restartreplace 64bit
Source: "build-assets\vcam\UnityCaptureFilter32.dll"; DestDir: "{app}\vcam"; Flags: ignoreversion restartreplace 32bit
Source: "build-assets\vcam\UnityCapture-Licence.md"; DestDir: "{app}\vcam"; Flags: ignoreversion

Source: "build-assets\vcam\UnityCaptureFilter64.dll"; DestName: "camera64-check.dll"; Flags: dontcopy
Source: "build-assets\vcam\UnityCaptureFilter32.dll"; DestName: "camera32-check.dll"; Flags: dontcopy

[Icons]
Name: "{group}\Weechat Swap Live"; Filename: "{app}\Weechat.exe"
Name: "{autodesktop}\Weechat Swap Live"; Filename: "{app}\Weechat.exe"

[Run]
Filename: "{app}\Weechat.exe"; Description: "Lancer Weechat Swap Live"; Flags: nowait postinstall; Check: CameraInstalled

[UninstallRun]
Filename: "{sys}\regsvr32.exe"; Parameters: "/u /s ""{app}\vcam\UnityCaptureFilter64.dll"""; Flags: runhidden; RunOnceId: "UnregVcam64"
Filename: "{syswow64}\regsvr32.exe"; Parameters: "/u /s ""{app}\vcam\UnityCaptureFilter32.dll"""; Flags: runhidden; RunOnceId: "UnregVcam32"

[Code]
var
  CameraReady: Boolean;

function CameraInstalled: Boolean;
begin
  Result := CameraReady;
end;

function RegisterCamera(const Tool, DllPath, Probe, BaseId, PortraitId: String;
  const RegistryRoot: Integer): Boolean;
var
  ExitCode: Integer;
  Name: String;
begin
  Result := False;
  if not FileExists(DllPath) then
  begin
    Log('Camera DLL missing.');
    Exit;
  end;
  ExtractTemporaryFile(Probe);
  { Do not declare success when a locked old DLL awaits replacement on reboot. }
  if GetSHA256OfFile(DllPath) <> GetSHA256OfFile(ExpandConstant('{tmp}\') + Probe) then
  begin
    Log('Camera DLL replacement pending; restart required.');
    Exit;
  end;
  if not Exec(Tool, '/s "/i:UnityCaptureName=Weechat Camera" "' + DllPath + '"',
    '', SW_HIDE, ewWaitUntilTerminated, ExitCode) then Exit;
  if ExitCode <> 0 then
  begin
    Log(Format('Camera registration failed: %d', [ExitCode]));
    Exit;
  end;
  if not RegQueryStringValue(RegistryRoot, 'Software\Classes\CLSID\' + BaseId, '', Name) then Exit;
  if Name <> 'Weechat Camera' then Exit;
  if not RegQueryStringValue(RegistryRoot, 'Software\Classes\CLSID\' + PortraitId, '', Name) then Exit;
  Result := Name = 'Weechat Camera Portrait';
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep <> ssPostInstall then Exit;
  CameraReady := True;
  if IsWin64 then
    CameraReady := RegisterCamera(ExpandConstant('{sys}\regsvr32.exe'),
      ExpandConstant('{app}\vcam\UnityCaptureFilter64.dll'), 'camera64-check.dll',
      '{5C2CD55C-92AD-4999-8666-912BD3E70010}', '{5C2CD55C-92AD-4999-8666-912BD3E70012}', HKLM64);
  CameraReady := RegisterCamera(ExpandConstant('{syswow64}\regsvr32.exe'),
    ExpandConstant('{app}\vcam\UnityCaptureFilter32.dll'), 'camera32-check.dll',
    '{5C2CD55C-92AD-4999-8666-912BD3E70020}', '{5C2CD55C-92AD-4999-8666-912BD3E70022}', HKLM32) and CameraReady;
  if not CameraReady then
    MsgBox('Les deux caméras Weechat ne sont pas encore prêtes. Fermez les applications d’appel, redémarrez Windows puis relancez cet installateur. Weechat ne sera pas lancé automatiquement.', mbError, MB_OK);
end;
