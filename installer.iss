; Inno Setup script for Scout Trainer
; Build the app first (npm run build), then compile this script with ISCC.exe installer.iss
; The installer is written to the "installer-output" folder.

#define MyAppName "Scout Trainer"
#ifndef MyAppVersion
  #define MyAppVersion "1.0.0"
#endif
#define MyAppPublisher "Scout Trainer"
#define MyAppExeName "scout-trainer.exe"

[Setup]
AppId={{B7A1C5E2-3D4F-4E8A-9C61-5A2F7D0E9B14}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
OutputDir=installer-output
OutputBaseFilename=ScoutTrainer-Setup-{#MyAppVersion}
SetupIconFile=src-tauri\icons\icon.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "src-tauri\target\release\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion
Source: "helper.pdf"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

[Code]
// Scout Trainer needs the Microsoft Edge WebView2 runtime (preinstalled on Windows 11).
function WebView2Installed(): Boolean;
var
  Version: String;
begin
  Result :=
    RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Version) or
    RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Version) or
    RegQueryStringValue(HKCU, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Version);
  Result := Result and (Version <> '') and (Version <> '0.0.0.0');
end;

function InitializeSetup(): Boolean;
begin
  Result := True;
  if not WebView2Installed() then
    MsgBox('The Microsoft Edge WebView2 runtime was not detected.' + #13#10 +
           'Scout Trainer needs it to run. Download it from:' + #13#10 +
           'https://developer.microsoft.com/microsoft-edge/webview2/', mbInformation, MB_OK);
end;

procedure InitializeWizard();
var
  Prefix, Heart, Name: TNewStaticText;
  X: Integer;
begin
  X := ScaleX(20);
  Prefix := TNewStaticText.Create(WizardForm);
  Prefix.Parent := WizardForm;
  Prefix.Caption := 'Created with';
  Prefix.Left := X;
  Prefix.Top := WizardForm.CancelButton.Top + ScaleY(4);
  Prefix.Font.Style := [fsBold];

  Heart := TNewStaticText.Create(WizardForm);
  Heart.Parent := WizardForm;
  Heart.Caption := #9829;
  Heart.Font.Color := clRed;
  Heart.Font.Style := [fsBold];
  Heart.Left := Prefix.Left + Prefix.Width + ScaleX(4);
  Heart.Top := Prefix.Top;

  Name := TNewStaticText.Create(WizardForm);
  Name.Parent := WizardForm;
  Name.Caption := 'Rayen Mhamdi';
  Name.Font.Style := [fsBold];
  Name.Left := Heart.Left + Heart.Width + ScaleX(4);
  Name.Top := Prefix.Top;
end;
