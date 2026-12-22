$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework
[Console]::InputEncoding = [Text.Encoding]::UTF8
$data = [Console]::In.ReadToEnd() | ConvertFrom-Json
[xml]$layout = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Title="RepoCue | Pemeriksaan agen" Width="670" Height="540" MinWidth="590" MinHeight="460" WindowStartupLocation="CenterScreen" Background="#F7F9FC" Topmost="True" FontFamily="Segoe UI">
 <Window.Resources>
  <Style TargetType="Button">
   <Setter Property="FontSize" Value="14"/><Setter Property="FontWeight" Value="SemiBold"/>
   <Setter Property="Padding" Value="19,10"/><Setter Property="Cursor" Value="Hand"/>
   <Setter Property="Background" Value="White"/><Setter Property="Foreground" Value="#23334B"/>
   <Setter Property="BorderBrush" Value="#C8D2DE"/>
   <Setter Property="Template"><Setter.Value><ControlTemplate TargetType="Button">
    <Border Name="Frame" Background="{TemplateBinding Background}" CornerRadius="7" BorderBrush="{TemplateBinding BorderBrush}" BorderThickness="1" Padding="{TemplateBinding Padding}">
     <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/>
    </Border>
    <ControlTemplate.Triggers>
     <Trigger Property="IsMouseOver" Value="True"><Setter TargetName="Frame" Property="Opacity" Value="0.78"/></Trigger>
     <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="Frame" Property="BorderBrush" Value="#3A83D5"/></Trigger>
     <Trigger Property="IsEnabled" Value="False"><Setter TargetName="Frame" Property="Opacity" Value="0.40"/></Trigger>
    </ControlTemplate.Triggers>
   </ControlTemplate></Setter.Value></Setter>
  </Style>
 </Window.Resources>
 <Grid Margin="26,22">
  <Grid.RowDefinitions>
   <RowDefinition Height="Auto"/><RowDefinition Height="Auto"/><RowDefinition Height="Auto"/>
   <RowDefinition Height="*"/><RowDefinition Height="Auto"/><RowDefinition Height="Auto"/>
  </Grid.RowDefinitions>
  <DockPanel>
   <Border Name="Badge" DockPanel.Dock="Right" CornerRadius="6" Padding="12,5">
    <TextBlock Name="Status" FontSize="13" FontWeight="Bold" Foreground="White"/>
   </Border>
   <TextBlock Text="RepoCue" FontSize="21" FontWeight="Bold" Foreground="#173554"/>
  </DockPanel>
  <TextBlock Grid.Row="1" Name="Summary" FontSize="19" FontWeight="SemiBold" Foreground="#17293D" Margin="0,16,0,6" TextWrapping="Wrap"/>
  <TextBlock Grid.Row="2" Name="Target" Foreground="#495E76" FontSize="14" TextTrimming="CharacterEllipsis" Margin="0,0,0,15"/>
  <Border Grid.Row="3" Padding="14" Background="#142338" CornerRadius="9">
   <TextBox Name="Details" IsReadOnly="True" BorderThickness="0" Background="Transparent" Foreground="#E1EDFA" FontFamily="Consolas" FontSize="14" TextWrapping="Wrap" VerticalScrollBarVisibility="Auto"/>
  </Border>
  <StackPanel Grid.Row="4" Margin="0,12,0,18">
   <TextBlock Text="Pemeriksaan terbatas. Lanjutkan hanya jika Anda mengenali seluruh perintah di Codex." TextWrapping="Wrap" Foreground="#465B72" FontSize="13"/>
   <TextBlock Name="Time" FontSize="13" Foreground="#465B72" Margin="0,4,0,0"/>
  </StackPanel>
  <DockPanel Grid.Row="5" LastChildFill="False">
   <Button Name="Other" Content="Cari alternatif" DockPanel.Dock="Left"/>
   <Button Name="Proceed" Content="Tetap instal" DockPanel.Dock="Right" Foreground="White" Background="#165449" BorderBrush="#165449"/>
   <Button Name="Cancel" Content="Batalkan" IsCancel="True" DockPanel.Dock="Right" Margin="0,0,10,0"/>
  </DockPanel>
 </Grid>
</Window>
'@
$window = [Windows.Markup.XamlReader]::Load([Xml.XmlNodeReader]::new($layout))
$window.FindName('Badge').Background = @{NO_FLAGS='#14665B';REVIEW='#995400';BLOCK='#AD3343'}[$data.status]
$window.FindName('Status').Text = $data.status
$window.FindName('Summary').Text = $data.summary
$window.FindName('Target').Text = $data.action + '   |   ' + $data.target
$window.FindName('Details').Text = $data.details
$proceed = $window.FindName('Proceed')
if ($data.isClone) { $proceed.Content = 'Tetap unduh' }
if ($data.locked) { $proceed.Content = 'Diblokir'; $proceed.IsEnabled = $false }
$window.Tag = 'cancel'
$proceed.Add_Click({ $window.Tag = 'continue'; $window.Close() })
$window.FindName('Other').Add_Click({ $window.Tag = 'alternatives'; $window.Close() })
$window.FindName('Cancel').Add_Click({ $window.Close() })
$timer = [Windows.Threading.DispatcherTimer]::new()
$timer.Interval = [TimeSpan]::FromSeconds(1)
$deadline = [DateTime]::UtcNow.AddSeconds(90)
$window.FindName('Time').Text = 'Otomatis batal dalam 90 detik.'
$timer.Add_Tick({
  $remaining = [Math]::Ceiling(($deadline - [DateTime]::UtcNow).TotalSeconds)
  $window.FindName('Time').Text = "Otomatis batal dalam $remaining detik."
  if ($remaining -le 0) { $window.Close() }
})
$timer.Start()
try { [void]$window.ShowDialog(); [Console]::WriteLine($window.Tag) }
finally { $timer.Stop() }
